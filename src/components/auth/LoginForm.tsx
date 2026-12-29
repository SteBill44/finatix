import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import SocialSignInButtons from "./SocialSignInButtons";
import { Eye, EyeOff, Mail, Lock } from "lucide-react";
import { loginSchema } from "@/lib/validation";
import { awaitingMfaCode, peekReturnTo } from "@/lib/returnTo";
import { BrandText } from "@/components/BrandName";

interface Props {
  onForgotPassword: () => void;
  onSignup: () => void;
}

const LoginForm = ({ onForgotPassword, onSignup }: Props) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");

  const { signIn, signOut, session } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Resume the authenticator step after a refresh: the password session
  // already exists, but protected pages stay closed until aal2.
  useEffect(() => {
    if (!awaitingMfaCode(session) || mfaFactorId) return;
    void supabase.auth.mfa.listFactors().then(({ data }) => {
      const verifiedTotp = data?.totp.find((factor) => factor.status === "verified");
      if (verifiedTotp) setMfaFactorId(verifiedTotp.id);
    });
  }, [session, mfaFactorId]);

  // Back to the page the visitor first asked for, otherwise the dashboard.
  // Read before signing in: the remembered page is cleared as soon as the
  // user arrives on it, which can happen before this form finishes.
  const returnToRef = useRef<string | null>(null);
  const goToDestination = (isFirstSignIn: boolean | undefined) => {
    const returnTo = returnToRef.current;
    navigate(returnTo ?? "/dashboard", {
      state: !returnTo && isFirstSignIn ? { firstSignIn: true } : undefined,
    });
  };

  const checkIsFirstSignIn = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    const { data: profile } = await supabase
      .from("profiles")
      .select("first_sign_in_at")
      .eq("user_id", user.id)
      .maybeSingle();
    return !profile?.first_sign_in_at;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = loginSchema.safeParse({ email, password });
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
    returnToRef.current = peekReturnTo();
    try {
      const { error, isFirstSignIn } = await signIn(email, password, rememberMe);
      if (error) {
        if (error.message.includes("Invalid login credentials")) {
          toast({
            title: "No account found",
            description: "We couldn't find an account with those details. Create one to get started.",
          });
          onSignup();
        } else {
          toast({
            title: "Login failed",
            description: error.message,
            variant: "destructive",
          });
        }
      } else {
        const { data } = await supabase.auth.mfa.listFactors();
        const verifiedTotp = data?.totp.find((factor) => factor.status === "verified");
        if (verifiedTotp) {
          setMfaFactorId(verifiedTotp.id);
          return;
        }

        toast({
          title: isFirstSignIn ? <BrandText text="Welcome to Finatix!" /> : "Welcome back!",
          description: "You have successfully logged in.",
        });
        goToDestination(isFirstSignIn);
      }
    } catch {
      toast({ title: "Error", description: "Something went wrong. Please try again.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId || mfaCode.length < 6) return;

    setLoading(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: mfaFactorId,
      code: mfaCode,
    });
    setLoading(false);

    if (error) {
      toast({ title: "Verification failed", description: "Please check the code and try again.", variant: "destructive" });
      return;
    }

    const isFirstSignIn = await checkIsFirstSignIn();
    toast({
      title: isFirstSignIn ? <BrandText text="Welcome to Finatix!" /> : "Welcome back!",
      description: "You have successfully logged in.",
    });
    goToDestination(isFirstSignIn);
  };

  const busy = loading;

  return (
    <>
      {mfaFactorId ? (
        <form onSubmit={handleMfaSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="mfaCode">Authenticator code</Label>
            <Input
              id="mfaCode"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={mfaCode}
              onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading || mfaCode.length < 6}>
            {loading ? "Verifying..." : "Verify Code"}
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => {
              setMfaFactorId(null);
              void signOut();
            }}
            disabled={loading}
          >
            Back to sign in
          </Button>
        </form>
      ) : (
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10 h-9"
            />
          </div>
          {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <button
              type="button"
              onClick={onForgotPassword}
              className="text-xs text-primary hover:underline"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 pr-10 h-9"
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
        </div>

        <div className="flex items-center gap-2">
          <Checkbox
            id="rememberMe"
            checked={rememberMe}
            onCheckedChange={(checked) => setRememberMe(checked === true)}
          />
          <Label htmlFor="rememberMe" className="text-sm font-normal cursor-pointer">
            Stay signed in for 7 days
          </Label>
        </div>

        <Button type="submit" className="w-full h-9" disabled={busy}>
          {loading ? "Please wait..." : "Sign In"}
        </Button>
      </form>
      )}

      {!mfaFactorId && <><div className="relative my-4">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
        </div>
      </div>

      <SocialSignInButtons disabled={busy} />

      <div className="mt-4 text-center">
        <p className="text-sm text-muted-foreground">
          Don't have an account?{" "}
          <button type="button" onClick={onSignup} className="text-primary font-medium hover:underline">
            Sign up
          </button>
        </p>
      </div>
      </>}
    </>
  );
};

export default LoginForm;
