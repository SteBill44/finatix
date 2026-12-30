import { isProfileComplete } from "@/lib/profile";
import { lazy, Suspense, useEffect } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation, useNavigate, Navigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/contexts/AuthContext";
import { CookieConsentProvider } from "@/contexts/CookieConsentContext";
import { AdminViewProvider } from "@/contexts/AdminViewContext";
import { PerformanceProvider } from "@/contexts/PerformanceContext";
import ScrollToTop from "@/components/ScrollToTop";
import SmoothScroll from "@/components/SmoothScroll";
import { supabase } from "@/integrations/supabase/client";
import {
  clearLearningContext,
  learningContextDestination,
  loadLearningContext,
} from "@/lib/learningContext";
import { awaitingMfaCode, peekReturnTo } from "@/lib/returnTo";
import { applyPendingMarketingConsent, fetchMyMarketingConsent } from "@/lib/marketingConsentApi";

import PageTransition from "@/components/PageTransition";
import AnalyticsProvider from "@/components/AnalyticsProvider";
import ErrorBoundary from "@/components/ErrorBoundary";
import ProtectedRoute from "@/components/ProtectedRoute";
import { NoIndex } from "@/components/SEOHead";
import { FeatureErrorBoundary } from "@/components/FeatureErrorBoundary";
import RouteLoader from "@/components/RouteLoader";

// Lazy load all page components
const Index = lazy(() => import("./pages/Index"));
const CimaJourney = lazy(() => import("./pages/CimaJourney"));
const WhyCIMA = lazy(() => import("./pages/WhyCIMA"));
const Courses = lazy(() => import("./pages/Courses"));
const CourseDetail = lazy(() => import("./pages/CourseDetail"));
const Lesson = lazy(() => import("./pages/Lesson"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Pricing = lazy(() => import("./pages/Pricing"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Auth = lazy(() => import("./pages/Auth"));
const Quiz = lazy(() => import("./pages/Quiz"));
const ExamMode = lazy(() => import("./pages/ExamMode"));
const MockExam = lazy(() => import("./pages/MockExam"));
const Admin = lazy(() => import("./pages/Admin"));
const Achievements = lazy(() => import("./pages/Achievements"));
const Discussions = lazy(() => import("./pages/Discussions"));
const ManageAccount = lazy(() => import("./pages/ManageAccount"));
const NotFound = lazy(() => import("./pages/NotFound"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const CookiePolicy = lazy(() => import("./pages/CookiePolicy"));
const HelpCentre = lazy(() => import("./pages/HelpCentre"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const CertificatePreviewPage = lazy(() => import("./pages/CertificatePreviewPage"));
const CookieConsent = lazy(() => import("@/components/CookieConsent"));
const CertificateVerify = lazy(() => import("./pages/CertificateVerify"));
const Certificates = lazy(() => import("./pages/Certificates"));
const Referrals = lazy(() => import("./pages/Referrals"));
const PracticeMode = lazy(() => import("./pages/PracticeMode"));
const Brand = lazy(() => import("./pages/Brand"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Flashcards = lazy(() => import("./pages/Flashcards"));
const FlashcardStudy = lazy(() => import("./pages/FlashcardStudy"));
const CompleteProfile = lazy(() => import("./pages/CompleteProfile"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
const PaperLanding = lazy(() => import("./pages/PaperLanding"));
const CourseDashboardSample = lazy(() => import("./pages/CourseDashboardSample"));



const Checkout = lazy(() => import("./pages/Checkout"));
const CheckoutReturn = lazy(() => import("./pages/CheckoutReturn"));
const CheckoutPay = lazy(() => import("./pages/CheckoutPay"));

// Configure QueryClient with global error handling
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        const err = error as { status?: number; message?: string };
        if (err.status && err.status >= 400 && err.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
      staleTime: 30 * 1000,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});

// Loading fallback for lazy-loaded routes: navigation stays, content shows a placeholder
const PageLoader = RouteLoader;

// Sends a retired URL to its replacement and keeps filters such as ?level=management
const RedirectKeepingSearch = ({ to }: { to: string }) => {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
};

// Helper to wrap protected routes with error boundary
const Protected = ({ children, feature }: { children: React.ReactNode; feature: string }) => (
  <ProtectedRoute>
    <NoIndex />
    <FeatureErrorBoundary featureName={feature}>
      <PageTransition>{children}</PageTransition>
    </FeatureErrorBoundary>
  </ProtectedRoute>
);

// Helper to wrap public routes with error boundary
const Public = ({ children, feature }: { children: React.ReactNode; feature: string }) => (
  <FeatureErrorBoundary featureName={feature}>
    <PageTransition>{children}</PageTransition>
  </FeatureErrorBoundary>
);

const AnimatedRoutes = () => {
  const location = useLocation();

  return (
    <Suspense fallback={<PageLoader />}>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          {/* Public routes */}
          <Route path="/" element={<Public feature="Home"><Index /></Public>} />
          {import.meta.env.DEV && (
            <Route path="/preview/course-dashboard" element={<Public feature="Course dashboard sample"><CourseDashboardSample /></Public>} />
          )}
          <Route path="/cima-journey" element={<Public feature="Where to start"><CimaJourney /></Public>} />
          <Route path="/why-cima" element={<Public feature="Why CIMA"><WhyCIMA /></Public>} />
          {/* Former entry pages: one catalogue and one beginner guide replace them */}
          <Route path="/start" element={<RedirectKeepingSearch to="/courses" />} />
          <Route path="/start/new" element={<Navigate to="/cima-journey" replace />} />
          <Route path="/start/paper" element={<RedirectKeepingSearch to="/courses" />} />
          <Route path="/start/case-study" element={<Navigate to="/courses?case=1" replace />} />
          <Route path="/papers/:paperCode" element={<Public feature="Paper Landing"><PaperLanding /></Public>} />

          <Route path="/courses" element={<Public feature="Courses"><Courses /></Public>} />
          <Route path="/courses/:courseId" element={<Public feature="Course Detail"><CourseDetail /></Public>} />
          <Route path="/pricing" element={<Public feature="Pricing"><Pricing /></Public>} />
          <Route path="/about" element={<Public feature="About"><About /></Public>} />
          <Route path="/contact" element={<Public feature="Contact"><Contact /></Public>} />
          <Route path="/auth" element={<Public feature="Authentication"><Auth /></Public>} />
          <Route path="/privacy" element={<Public feature="Privacy Policy"><PrivacyPolicy /></Public>} />
          <Route path="/cookies" element={<Public feature="Cookie Policy"><CookiePolicy /></Public>} />
          <Route path="/help" element={<Public feature="Help Centre"><HelpCentre /></Public>} />
          <Route path="/terms" element={<Public feature="Terms of Service"><TermsOfService /></Public>} />
          <Route path="/verify" element={<Public feature="Certificate Verification"><CertificateVerify /></Public>} />
          <Route path="/brand" element={<Public feature="Brand"><Brand /></Public>} />

          {/* Protected routes - require authentication */}
          <Route path="/courses/:courseId/lesson/:lessonId" element={<Protected feature="Lesson"><Lesson /></Protected>} />
          <Route path="/dashboard" element={<Protected feature="Dashboard"><Dashboard /></Protected>} />
          <Route path="/quiz/:quizId" element={<Protected feature="Quiz"><Quiz /></Protected>} />
          <Route path="/exam/:quizId" element={<Protected feature="Exam"><ExamMode /></Protected>} />
          <Route path="/mock-exam/:quizId" element={<Protected feature="Mock Exam"><MockExam /></Protected>} />
          <Route path="/admin" element={<Protected feature="Admin"><Admin /></Protected>} />
          <Route path="/achievements" element={<Protected feature="Achievements"><Achievements /></Protected>} />
          <Route path="/discussions" element={<Protected feature="Discussions"><Discussions /></Protected>} />
          <Route path="/account" element={<Protected feature="Account"><ManageAccount /></Protected>} />
          <Route path="/certificate-preview" element={<Protected feature="Certificate Preview"><CertificatePreviewPage /></Protected>} />
          <Route path="/certificates" element={<Protected feature="Certificates"><Certificates /></Protected>} />
          <Route path="/referrals" element={<Protected feature="Referrals"><Referrals /></Protected>} />
          <Route path="/practice/:courseSlug" element={<Protected feature="Practice Mode"><PracticeMode /></Protected>} />
          <Route path="/notifications" element={<Protected feature="Notifications"><Notifications /></Protected>} />
          <Route path="/flashcards" element={<Protected feature="Flashcards"><Flashcards /></Protected>} />
          <Route path="/flashcards/:deckId" element={<Protected feature="Flashcard Study"><FlashcardStudy /></Protected>} />
          <Route path="/complete-profile" element={<Protected feature="Complete Profile"><CompleteProfile /></Protected>} />
          <Route path="/unsubscribe" element={<Public feature="Unsubscribe"><Unsubscribe /></Public>} />
          
          
          <Route path="/checkout" element={<Public feature="Checkout"><Checkout /></Public>} />
          <Route path="/checkout/pay" element={<Public feature="Checkout Payment"><CheckoutPay /></Public>} />
          <Route path="/checkout/return" element={<Public feature="Checkout Return"><CheckoutReturn /></Public>} />

          <Route path="*" element={<Public feature="Not Found"><NotFound /></Public>} />
        </Routes>
      </AnimatePresence>
    </Suspense>
  );
};

// Linking earlier guest purchases must never block sign-in, but a failure
// should be visible. Only the error code and message are logged: no ids.
const reportClaimFailure = (name: string) => (problem: unknown) => {
  const detail = (problem ?? {}) as { code?: string; message?: string };
  console.error(`${name} failed`, {
    code: detail.code ?? null,
    message: detail.message ?? "Unknown error",
  });
};

const claimGuestPurchase = (name: "claim_guest_purchases" | "claim_guest_membership") => {
  const report = reportClaimFailure(name);
  void Promise.resolve(supabase.rpc(name)).then(
    ({ error }: { error: unknown }) => {
      if (error) report(error);
    },
    report,
  );
};

// Send newly signed-in users on from the public entry pages: to the page they
// first asked for, else the learning they chose, else the dashboard.
const PostSignInRedirect = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (
        event === "SIGNED_IN" &&
        (location.pathname === "/" || location.pathname === "/auth")
      ) {
        const userId = session?.user?.id;
        if (userId) {
          // Link any course bought before this account existed
          claimGuestPurchase("claim_guest_purchases");
          claimGuestPurchase("claim_guest_membership");
          try {
            await applyPendingMarketingConsent();
          } catch {
            // Consent can still be set on complete-profile or in account settings.
          }
        }
        // An authenticator code is still owed: the sign-in form finishes the
        // job and sends the user on once the code is accepted.
        if (location.pathname === "/auth" && awaitingMfaCode(session)) return;
        if (userId) {
          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("first_name, last_name, cima_id")
            .eq("user_id", userId)
            .maybeSingle();
          // If the profile can't be read, don't trap the user on a form: send
          // them on and let the enrolment gate ask later. The chosen learning
          // destination is kept for /complete-profile to consume.
          const needsProfile = !profileError && !isProfileComplete(profile);
          let needsMarketingChoice = false;
          if (!profileError && session?.user?.created_at) {
            const createdAt = new Date(session.user.created_at).getTime();
            const accountIsNew = createdAt > 0 && Date.now() - createdAt < 24 * 60 * 60 * 1000;
            if (accountIsNew) {
              try {
                const consent = await fetchMyMarketingConsent();
                needsMarketingChoice = !consent.recorded;
              } catch {
                needsMarketingChoice = false;
              }
            }
          }
          if (needsProfile || needsMarketingChoice) {
            navigate("/complete-profile", { replace: true });
            return;
          }
        }
        // Land them in the learning they chose before signing up, if any.
        // The choice is used once, then cleared so later sign-ins go to the
        // dashboard rather than an old course page.
        // A protected page they were trying to open takes priority over both.
        const chosen = loadLearningContext();
        clearLearningContext();
        navigate(peekReturnTo() ?? learningContextDestination(chosen), { replace: true });

      }
    });
    return () => subscription.unsubscribe();
  }, [navigate, location.pathname]);

  return null;
};

const App = () => {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark" attribute="class" enableSystem={true}>
        
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <AdminViewProvider>
              <CookieConsentProvider>
                <TooltipProvider>
                  <Sonner />
                  <BrowserRouter>
                    <PerformanceProvider>
                      <PostSignInRedirect />
                      <AnalyticsProvider />
                      <SmoothScroll />
                      <ScrollToTop />
                      <AnimatedRoutes />
                      <Suspense fallback={null}>
                        <CookieConsent />
                      </Suspense>
                    </PerformanceProvider>
                  </BrowserRouter>
                </TooltipProvider>
              </CookieConsentProvider>
            </AdminViewProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default App;
