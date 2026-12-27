import { ReactNode, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { usePerformanceMonitoring } from "@/hooks/usePerformanceMonitoring";
import { setApiLogger } from "@/lib/api/client";
import { setPerformanceErrorLogger } from "@/lib/errorTracking";
import { PerformanceContext } from "@/contexts/performance-context";

export function PerformanceProvider({ children }: { children: ReactNode }) {
  const { logPageLoad, logApiCall, logError } = usePerformanceMonitoring();
  const location = useLocation();

  // Connect the API logger globally
  useEffect(() => {
    setApiLogger(logApiCall);
    setPerformanceErrorLogger(logError);
    
    return () => {
      setApiLogger(() => {});
      setPerformanceErrorLogger(() => {});
    };
  }, [logApiCall, logError]);

  // Track page loads on route changes
  useEffect(() => {
    logPageLoad(location.pathname);
  }, [location.pathname, logPageLoad]);

  return (
    <PerformanceContext.Provider value={{ logPageLoad, logApiCall, logError }}>
      {children}
    </PerformanceContext.Provider>
  );
}
