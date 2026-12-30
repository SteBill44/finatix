import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Eye, EyeOff, Mail, Lock, User, CreditCard, Gift, AlertCircle } from "lucide-react";
import { signupSchema } from "@/lib/validation";
import { funnel } from "@/lib/analytics";
import { peekReturnTo } from "@/lib/returnTo";
import { BrandText } from "@/components/BrandName";
import PasswordRequirements from "./PasswordRequirements";
import MarketingConsentCheckbox from "./MarketingConsentCheckbox";
import SocialSignInButtons from "./SocialSignInButtons";
import { signupConsentMetadata } from "@/lib/marketingConsent";
import { recordMarketingConsent } from "@/lib/marketingConsentApi";

interface Props {
  onLogin: () => void;
  initialReferralCode?: string;
}

const SignupForm = ({ onLogin, initialReferralCode = "" }: Props) => {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [cimaId, setCimaId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [emailExistsError, setEmailExistsError] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  const { signUp } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    funnel.signupStarted("email");
    setErrors({});
    setEmailExistsError(false);

    const result = signupSchema.safeParse({ firstName, lastName, cimaId, email, password, confirmPassword });
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.issues.forEach((err) => {
        const field = err.path[0];
        if (field && !(field in fieldErrors)) fieldErrors[field as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setLoading(true);
    // Read before signing up: it is cleared as soon as the user reaches the page.
    const returnTo = peekReturnTo();
    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`;
      const consent = signupConsentMetadata(marketingOptIn, "signup_email");
      const { error } = await signUp(email, password, fullName, {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        cima_id: cimaId.trim() || undefined,
        ...consent,
      });

      if (error) {
        if (error.message.includes("User already registered") || error.message.includes("already exists")) {
          setEmailExistsError(true);
        } else {
          toast({ title: "Sign up failed", description: error.message, variant: "destructive" });
        }
        return;
      }

      const { data: { session } } = await supabase.auth.getSession();

      if (session) {
        try {
          await recordMarketingConsent(marketingOptIn, "signup_email");
        } catch {
          // The new-user trigger already stored the choice from signup metadata.
        }
      }

      if (!session) {
        // Email confirmation is required - ask the user to verify their inbox
        funnel.signupCompleted("email");
        setAwaitingConfirmation(true);
        return;
      }

      if (referralCode.trim()) {
        try {
          const { data: { user: newUser } } = await supabase.auth.getUser();
          if (newUser) {
            await supabase.rpc("apply_referral_code", {
              p_referred_id: newUser.id,
              p_code: referralCode.trim().toUpperCase(),
            });
          }
        } catch {
          // Referral is optional - silently ignore failures
        }
      }

      funnel.signupCompleted("email");
      toast({ title: "Account created!", description: <BrandText text="Welcome to Finatix. You can now access your dashboard." /> });
      navigate(returnTo ?? "/dashboard");
    } catch {
      toast({ title: "Error", description: "Something went wrong. Please try again.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (awaitingConfirmation) {
    return (
      <div className="text-center space-y-4 py-4">
        <div className="flex justify-center">
          <div className="rounded-full bg-primary/10 p-4">
            <Mail className="w-8 h-8 text-primary" />
          </div>
        </div>
        <h2 className="text-lg font-semibold text-foreground">Check your inbox</h2>
        <p className="text-sm text-muted-foreground">
          We've sent a confirmation link to <span className="font-medium text-foreground">{email}</span>.
          Click the link in the email to activate your account, then sign in.
        </p>
        <p className="text-xs text-muted-foreground">
          Can't find it? Check your spam or junk folder.
        </p>
        <Button variant="outline" className="w-full" onClick={onLogin}>
          Back to sign in
        </Button>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {emailExistsError && (
          <Alert variant="destructive" className="bg-destructive/10 border-destructive/50">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="ml-2">
              An account with this email already exists.{" "}
              <button
                type="button"
                onClick={onLogin}
                className="font-semibold underline underline-offset-2 hover:text-destructive-foreground"
              >
                Sign in instead
              </button>
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label htmlFor="cimaId">CIMA ID (optional)</Label>
          <div className="relative">
            <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              id="cimaId"
              type="text"
              placeholder="e.g., 1-482715"
              value={cimaId}
              onChange={(e) => setCimaId(e.target.value)}
              className="pl-10"
            />
          </div>
          {errors.cimaId && <p className="text-sm text-destructive">{errors.cimaId}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="firstName">First Name *</Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                id="firstName"
                type="text"
                placeholder="John"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="pl-10"
              />
            </div>
            {errors.firstName && <p className="text-sm text-destructive">{errors.firstName}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="lastName">Last Name *</Label>
            <Input
              id="lastName"
              type="text"
              placeholder="Smith"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
            {errors.lastName && <p className="text-sm text-destructive">{errors.lastName}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10"
            />
          </div>
          {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
          <PasswordRequirements password={password} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              id="confirmPassword"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="pl-10"
            />
          </div>
          {errors.confirmPassword && <p className="text-sm text-destructive">{errors.confirmPassword}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="referralCode" className="flex items-center gap-1">
            <Gift className="w-4 h-4 text-primary" />
            Referral Code <span className="text-xs text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="referralCode"
            type="text"
            placeholder="e.g., ABC12345"
            value={referralCode}
            onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
            className="font-mono tracking-wider uppercase"
            maxLength={12}
          />
          <p className="text-xs text-muted-foreground">
            Have a friend's referral code? Enter it to earn bonus credits!
          </p>
        </div>

        <MarketingConsentCheckbox
          checked={marketingOptIn}
          onCheckedChange={setMarketingOptIn}
          disabled={loading}
        />

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Please wait..." : "Create Account"}
        </Button>
      </form>

      <div className="relative my-4">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
        </div>
      </div>

      <SocialSignInButtons
        disabled={loading}
        marketingOptIn={marketingOptIn}
        captureMarketingChoice
      />

      <div className="mt-6 text-center">
        <p className="text-sm text-muted-foreground">
          Already have an account?{" "}
          <button type="button" onClick={onLogin} className="text-primary font-medium hover:underline">
            Sign in
          </button>
        </p>
      </div>
    </>
  );
};

export default SignupForm;
