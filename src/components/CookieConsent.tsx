import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useCookieConsent } from "@/contexts/cookie-consent";
import { useBottomBar } from "@/hooks/useBottomBar";

const CookieConsent = () => {
  const [showBanner, setShowBanner] = useState(false);
  const { hasConsented, acceptAll, declineAll } = useCookieConsent();
  const barRef = useBottomBar("cookie");

  useEffect(() => {
    if (!hasConsented) {
      // Small delay to avoid showing immediately on page load
      const timer = setTimeout(() => setShowBanner(true), 1000);
      return () => clearTimeout(timer);
    } else {
      setShowBanner(false);
    }
  }, [hasConsented]);

  const handleAccept = () => {
    acceptAll();
    setShowBanner(false);
  };

  const handleDecline = () => {
    declineAll();
    setShowBanner(false);
  };

  const handleClose = () => {
    // Just hide banner temporarily - will show again on next page load
    setShowBanner(false);
  };

  return (
    <AnimatePresence>
      {showBanner && (
        <motion.div
          role="region"
          aria-label="Cookie choices"
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          ref={barRef}
          // It sits above the bottom navigation and any page bar, and pages
          // reserve its height, so it never covers them or the footer.
          className="above-action-bar fixed left-0 right-0 z-50 px-2 pb-2 pt-1 lg:px-6 lg:pb-6 lg:pt-2"
        >
          <div className="container mx-auto max-w-4xl px-0">
            <div className="relative max-h-[60vh] overflow-y-auto rounded-lg border border-border bg-card p-3 shadow-lg md:p-6">
              <button
                onClick={handleClose}
                className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center text-muted-foreground transition-colors hover:text-foreground md:right-3 md:top-3"
                aria-label="Close"
              >
                <X className="h-4 w-4 md:h-5 md:w-5" />
              </button>

              <div className="flex flex-col items-start gap-2.5 md:flex-row md:items-center md:gap-4">
                <div className="flex-1 pr-7 md:pr-0">
                  <h3 className="sr-only font-semibold md:not-sr-only md:mb-1 md:text-lg">We value your privacy</h3>
                  <p className="text-xs leading-snug text-muted-foreground md:text-sm md:leading-normal">
                    We use cookies to enhance your browsing experience and analyse our traffic.
                    Declining will block non-essential cookies and analytics.{" "}
                    <Link to="/cookies" className="text-primary underline underline-offset-2 md:no-underline md:hover:underline">
                      Learn more
                    </Link>
                  </p>
                </div>

                <div className="grid w-full grid-cols-2 gap-2 md:flex md:w-auto">
                  <Button variant="outline" size="sm" onClick={handleDecline} className="h-10 md:h-9">
                    Decline
                  </Button>
                  <Button size="sm" onClick={handleAccept} className="h-10 md:h-9">
                    Accept All
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CookieConsent;
