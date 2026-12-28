import { ReactNode, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { awaitingMfaCode, clearReturnToIfReached } from "@/lib/returnTo";
import RouteLoader from "@/components/RouteLoader";

interface ProtectedRouteProps {
  children: ReactNode;
}

/** How long to wait for the app's sign-in state to catch up with a session that already exists. */
const CATCH_UP_MS = 4000;

const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const { user, session, loading } = useAuth();
  const location = useLocation();
  // The full address, so filters and anchors survive the trip through sign-in.
  const requested = `${location.pathname}${location.search}${location.hash}`;

  // Password sign-in creates an aal1 session before the authenticator step.
  // Protected pages stay closed until that code is accepted.
  const allowed = !!user && !awaitingMfaCode(session);

  // Right after signing in, the page can change before the app's sign-in
  // state has updated. Rather than bouncing to the sign-in form and back,
  // confirm with the stored session first and only redirect when there
  // really is none. The page itself still renders only once `allowed`.
  const [stored, setStored] = useState<"checking" | "signed-in" | "none">("checking");

  useEffect(() => {
    if (loading || allowed) return;
    let cancelled = false;
    setStored("checking");
    let timer: number | undefined;
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        const current = data.session;
        if (current?.user && !awaitingMfaCode(current)) {
          setStored("signed-in");
          timer = window.setTimeout(() => !cancelled && setStored("none"), CATCH_UP_MS);
        } else {
          setStored("none");
        }
      })
      .catch(() => {
        if (!cancelled) setStored("none");
      });
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [loading, allowed]);

  useEffect(() => {
    if (user) clearReturnToIfReached(requested);
  }, [user, requested]);

  if (loading) return <RouteLoader />;

  if (!allowed) {
    if (stored !== "none") return <RouteLoader />;
    return <Navigate to="/auth" state={{ from: requested }} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
