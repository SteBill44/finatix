import { createContext, useContext } from "react";

export type ConsentStatus = "accepted" | "declined" | "pending";

export interface ConsentPreferences {
  essential: boolean; // Always true - required for the site to function
  analytics: boolean;
  functional: boolean;
  marketing: boolean;
}

export interface CookieConsentContextType {
  consentStatus: ConsentStatus;
  preferences: ConsentPreferences;
  hasConsented: boolean;
  acceptAll: () => void;
  declineAll: () => void;
  updatePreferences: (preferences: Partial<ConsentPreferences>) => void;
  resetConsent: () => void;
  canSetCookie: (type: keyof ConsentPreferences) => boolean;
}

export const CookieConsentContext = createContext<CookieConsentContextType | undefined>(undefined);

export const useCookieConsent = () => {
  const context = useContext(CookieConsentContext);
  if (!context) {
    throw new Error("useCookieConsent must be used within a CookieConsentProvider");
  }
  return context;
};
