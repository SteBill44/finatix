import { useState, useEffect } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";

const BackToTop = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const toggleVisibility = () => {
      // Show button when scrolled down 400px
      setIsVisible(window.scrollY > 400);
    };

    window.addEventListener("scroll", toggleVisibility);
    return () => window.removeEventListener("scroll", toggleVisibility);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Desktop only: on phones and tablets a floating button would sit over page
  // controls (toggles, save buttons, list figures), and the bottom navigation
  // is already within reach.
  return (
    <Button
      onClick={scrollToTop}
      size="icon"
      className={`above-bottom-bars fixed right-4 z-40 hidden w-12 h-12 lg:inline-flex rounded-full bg-primary hover:bg-primary-hover shadow-lg shadow-primary/30 transition-all duration-300 ${
        isVisible
          ? "opacity-100 translate-y-0"
          : "opacity-0 translate-y-4 pointer-events-none"
      }`}
      aria-label="Back to top"
    >
      <ArrowUp className="w-5 h-5" />
    </Button>
  );
};

export default BackToTop;
