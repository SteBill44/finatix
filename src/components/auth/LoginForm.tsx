import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { Eye, EyeOff, Mail, Lock } from "lucide-react";
import { loginSchema } from "@/lib/validation";
import { funnel } from "@/lib/analytics";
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
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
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

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    funnel.signupStarted("google");
    try {
      const { error } = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
      if (error) toast({ title: "Google Sign-In failed", description: error.message, variant: "destructive" });
    } catch {
      toast({ title: "Error", description: "Something went wrong with Google Sign-In.", variant: "destructive" });
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setAppleLoading(true);
    funnel.signupStarted("apple");
    try {
      const { error } = await lovable.auth.signInWithOAuth("apple", { redirect_uri: window.location.origin });
      if (error) toast({ title: "Apple Sign-In failed", description: error.message, variant: "destructive" });
    } catch {
      toast({ title: "Error", description: "Something went wrong with Apple Sign-In.", variant: "destructive" });
    } finally {
      setAppleLoading(false);
    }
  };

  const busy = loading || googleLoading || appleLoading;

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

      <div className="flex flex-col gap-2">
        <Button type="button" variant="outline" className="w-full h-9" onClick={handleGoogleSignIn} disabled={busy}>
          {googleLoading ? "Connecting..." : (
            <>
              <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Continue with Google
            </>
          )}
        </Button>

        <Button type="button" variant="outline" className="w-full h-9" onClick={handleAppleSignIn} disabled={busy}>
          {appleLoading ? "Connecting..." : (
            <>
              <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
              </svg>
              Continue with Apple
            </>
          )}
        </Button>
      </div>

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
