import { ReactNode, useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";
import { Loader2 } from "lucide-react";
import { awaitingMfaCode, clearReturnToIfReached } from "@/lib/returnTo";

interface ProtectedRouteProps {
  children: ReactNode;
}

const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const { user, session, loading } = useAuth();
  const location = useLocation();
  // The full address, so filters and anchors survive the trip through sign-in.
  const requested = `${location.pathname}${location.search}${location.hash}`;

  useEffect(() => {
    if (user) clearReturnToIfReached(requested);
  }, [user, requested]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: requested }} replace />;
  }

  // Password sign-in creates an aal1 session before the authenticator step.
  // Protected pages stay closed until that code is accepted.
  if (awaitingMfaCode(session)) {
    return <Navigate to="/auth" state={{ from: requested }} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
