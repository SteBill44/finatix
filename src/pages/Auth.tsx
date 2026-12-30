import { useState, useEffect } from "react";
import { Link, useSearchParams, useLocation } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import SEOHead from "@/components/SEOHead";
import { ArrowLeft, LogIn } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import FinatixLogo from "@/components/FinatixLogo";
import { BrandText } from "@/components/BrandName";
import LoginForm from "@/components/auth/LoginForm";
import SignupForm from "@/components/auth/SignupForm";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { clearReturnTo, rememberReturnTo, safeInternalPath } from "@/lib/returnTo";

const PAGE_NAMES: Record<string, string> = {
  "/flashcards": "Flashcards",
  "/achievements": "Achievements",
  "/discussions": "Discussions",
  "/dashboard": "your Dashboard",
  
  "/ai-tutor": "the AI Tutor",
  "/certificates": "your Certificates",
  "/referrals": "Referrals",
  "/account": "your Account",
};

type AuthMode = "login" | "signup" | "forgot" | "reset";

const modeFromParams = (params: URLSearchParams): AuthMode => {
  const m = params.get("mode");
  if (m === "signup" || m === "reset" || m === "forgot") return m;
  return "login";
};

const HEADERS: Record<AuthMode, { title: string; subtitle: string }> = {
  login: { title: "Sign in to Finatix", subtitle: "" },
  signup: { title: "Create account", subtitle: "Open the four Certificate courses with a free account." },
  forgot: { title: "Reset Password", subtitle: "Enter your email to receive a password reset link" },
  reset: { title: "Set New Password", subtitle: "Enter your new password below" },
};

const Auth = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  // Only a page inside this site is ever accepted as the place to go back to.
  const redirectedFrom = safeInternalPath((location.state as { from?: unknown } | null)?.from);
  const redirectedFromName = redirectedFrom ? PAGE_NAMES[redirectedFrom.split(/[?#]/)[0]] ?? null : null;

  // Kept for this tab so it also survives Google and Apple sign-in. Opening
  // the sign-in page directly starts afresh and lands on the usual page.
  useEffect(() => {
    if (redirectedFrom) rememberReturnTo(redirectedFrom);
    else clearReturnTo();
  }, [redirectedFrom]);
  const [mode, setMode] = useState<AuthMode>(() => modeFromParams(searchParams));

  useEffect(() => {
    setMode(modeFromParams(searchParams));
  }, [searchParams]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("reset");
    });
    return () => subscription.unsubscribe();
  }, []);

  const { title, subtitle } = HEADERS[mode];

  return (
    <Layout>
      <SEOHead
        title={mode === "signup" ? "Sign Up" : mode === "forgot" ? "Reset Password" : "Sign In"}
        description={
          mode === "signup"
            ? "Create a Finatix account to study for your CIMA exams."
            : "Sign in to access your CIMA courses and track your progress."
        }
        noIndex
      />
      <section className="bg-background">
        <div className="container auth-shell px-5 md:px-8">
          <div className="hidden lg:block"><h2 className="section-title max-w-md">One account for all your CIMA study</h2><ul className="mt-6 max-w-sm space-y-3 text-muted-foreground"><li className="border-t border-border pt-3">The four Certificate courses are free.</li><li className="border-t border-border pt-3">Completed lessons and quiz results are saved, so you return to where you stopped.</li><li className="border-t border-border pt-3">Courses you buy stay in your account.</li></ul><Link to="/courses" className="mt-8 inline-block text-sm font-semibold underline decoration-primary decoration-2 underline-offset-4 hover:text-primary">Browse all exams</Link></div>
          <div className="auth-form">
            <div>
              {(mode === "forgot" || mode === "reset") && (
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to sign in
                </button>
              )}

              {redirectedFromName && mode === "login" && (
                <div className="mb-3 flex items-center gap-2 border-l-2 border-primary bg-secondary px-3 py-2 text-sm text-foreground">
                  <LogIn className="w-4 h-4 flex-shrink-0" />
                  <span>Sign in to access {redirectedFromName}</span>
                </div>
              )}

              <div className="mb-8">
                <div className="flex mb-5">
                  <FinatixLogo size="md" showText={false} linkTo={null} animated={false} />
                </div>
                <h1 className="mb-1 break-words text-2xl font-semibold text-foreground md:text-3xl lg:text-4xl"><BrandText text={title} /></h1>
                {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
              </div>


              {mode === "forgot" && (
                <ForgotPasswordForm onBack={() => setMode("login")} />
              )}

              {mode === "reset" && (
                <ResetPasswordForm />
              )}

              {mode === "login" && (
                <LoginForm
                  onForgotPassword={() => setMode("forgot")}
                  onSignup={() => setMode("signup")}
                />
              )}

              {mode === "signup" && (
                <SignupForm
                  onLogin={() => setMode("login")}
                  initialReferralCode={searchParams.get("ref") || ""}
                />
              )}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Auth;
