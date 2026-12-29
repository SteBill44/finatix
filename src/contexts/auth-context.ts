import { createContext, useContext } from "react";
import type { Session, User } from "@supabase/supabase-js";

interface CIMAData {
  first_name?: string;
  last_name?: string;
  cima_id?: string;
  marketing_emails_opt_in?: boolean;
  marketing_consent_wording_version?: string;
  marketing_consent_source?: string;
}

interface AuthError {
  message: string;
  type: "auth" | "network" | "unknown";
}

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  authError: AuthError | null;
  signUp: (email: string, password: string, fullName: string, cimaData?: CIMAData) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<{ error: Error | null; isFirstSignIn?: boolean }>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
