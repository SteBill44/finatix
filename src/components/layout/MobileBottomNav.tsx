import { Link, useLocation } from "react-router-dom";
import { Home, BookOpen, LayoutDashboard, User, GraduationCap, Layers } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useBottomBar } from "@/hooks/useBottomBar";

const MobileBottomNav = () => {
  const location = useLocation();
  const { user } = useAuth();
  const barRef = useBottomBar("nav");

  const navItems = user
    ? [
        { icon: Home, label: "Home", path: "/" },
        { icon: BookOpen, label: "Exams", path: "/courses" },
        { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
        { icon: Layers, label: "Flashcards", path: "/flashcards" },
        { icon: User, label: "Account", path: "/account" },
      ]
    : [
        { icon: Home, label: "Home", path: "/" },
        { icon: BookOpen, label: "Exams", path: "/courses" },
        { icon: GraduationCap, label: "Pricing", path: "/pricing" },
        { icon: User, label: "Sign In", path: "/auth" },
      ];

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  return (
    <nav ref={barRef} aria-label="Main" className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-card/95 backdrop-blur-sm border-t border-border safe-area-bottom">
      <div className="flex items-stretch justify-around min-h-16 px-1">
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`flex min-w-0 flex-1 basis-0 flex-col items-center justify-center py-2 px-0.5 text-center transition-colors ${
              isActive(item.path)
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <item.icon className="w-5 h-5 mb-1 shrink-0" aria-hidden="true" />
            <span className="max-w-full text-[10px] font-medium leading-tight min-[360px]:text-[11px]">{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
