import { createContext, useContext } from "react";

export interface PerformanceContextValue {
  logPageLoad: (path: string) => void;
  logApiCall: (endpoint: string, durationMs: number, success: boolean) => void;
  logError: (path: string, error: string) => void;
}

export const PerformanceContext = createContext<PerformanceContextValue | null>(null);

export function usePerformanceContext() {
  const context = useContext(PerformanceContext);
  if (!context) {
    // Return no-op functions if used outside provider (e.g., during SSR or tests)
    return {
      logPageLoad: () => {},
      logApiCall: () => {},
      logError: () => {},
    };
  }
  return context;
}
