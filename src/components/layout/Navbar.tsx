import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, X, Moon, Sun, LogOut, Shield, Trophy, MessageSquare, Settings, LayoutDashboard, Award, Search, Gift, Layers, Map } from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@/contexts/AuthContext";
import { useIsAdmin } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import ExamsMenu from "@/components/exams/ExamsMenu";
import ResourcesMenu from "@/components/layout/ResourcesMenu";
import { RESOURCE_LINKS } from "@/lib/siteStructure";
import FinatixLogo from "@/components/FinatixLogo";
import NotificationsBell from "@/components/notifications/NotificationsBell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [showSignOutDialog, setShowSignOutDialog] = useState(false);
  const [firstName, setFirstName] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { user, signOut } = useAuth();
  const { isAdmin } = useIsAdmin();

  useEffect(() => {
    const fetchProfile = async () => {
      if (user) {
        const { data } = await supabase
          .from("profiles")
          .select("full_name, first_name, avatar_url")
          .eq("user_id", user.id)
          .maybeSingle();
        
        const metadataFirstName =
          user.user_metadata?.first_name ||
          user.user_metadata?.full_name?.split(" ")[0] ||
          user.user_metadata?.name?.split(" ")[0] ||
          null;

        if (data) {
          setFirstName(data.first_name || data.full_name?.split(" ")[0] || metadataFirstName || "Student");
          setAvatarUrl(data.avatar_url);
        } else {
          setFirstName(metadataFirstName || "Student");
          setAvatarUrl(null);
        }
      } else {
        setFirstName(null);
        setAvatarUrl(null);
      }
    };
    
    fetchProfile();
  }, [user]);

  const navLinks = [
    { name: "Exams", path: "/courses" },
    { name: "Resources", path: "#resources" },
    { name: "Pricing", path: "/pricing" },
    { name: "About", path: "/about" },
    { name: "Contact", path: "/contact" },
    ...(user ? [{ name: "Dashboard", path: "/dashboard" }] : []),
  ];
  // Phones get the resource pages as plain links instead of a nested menu.
  const mobileLinks = navLinks.flatMap((link) => (link.path === "#resources" ? RESOURCE_LINKS : [link]));
  const resourcesActive = RESOURCE_LINKS.some((l) => !l.path.includes("#") && location.pathname.startsWith(l.path));

  const isActive = (path: string) => {
    const [p, q] = path.split("?");
    if (p.includes("#")) return false;
    if (q) return location.pathname === p && location.search === `?${q}`;
    return location.pathname.startsWith(p);
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const handleSignOut = async () => {
    setShowSignOutDialog(false);
    setIsOpen(false);
    await signOut();
    navigate("/");
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-md border-b border-border">
      <div className="container mx-auto px-5 md:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <FinatixLogo size="sm" />

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-5 xl:gap-7">
            {navLinks.map((link) => link.path === "/courses" ? <ExamsMenu key={link.path} active={location.pathname.startsWith("/courses") || location.pathname.startsWith("/papers")} /> : link.path === "#resources" ? <ResourcesMenu key={link.path} active={resourcesActive} /> : (
              <Link
                key={link.path}
                to={link.path}
                aria-current={isActive(link.path) ? "page" : undefined}
                className={`rounded text-sm font-medium transition-colors duration-200 ${
                  isActive(link.path) ? "text-primary" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {link.name}
              </Link>
            ))}
          </div>

          {/* Desktop CTA */}
          <div className="hidden lg:flex items-center gap-3">
            {isAdmin && (
              <Button asChild size="sm" variant="destructive" className="flex items-center gap-1.5 shadow-sm"><Link to="/admin">
                  <Shield className="w-4 h-4" />
                  Admin
                </Link></Button>
            )}
            {user ? (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" className="gap-2 px-3">
                    <Avatar className="w-7 h-7">
                      <AvatarImage src={avatarUrl || undefined} alt="Profile" />
                      <AvatarFallback className="bg-primary-foreground text-primary text-xs font-bold">
                        {firstName?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-bold max-w-[120px] truncate">
                      My account
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" sideOffset={4} className="w-48 bg-popover border border-border">
                  <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">Navigation</DropdownMenuLabel>
                  <DropdownMenuGroup>
                    <DropdownMenuItem asChild>
                      <Link to="/dashboard" className="cursor-pointer flex items-center">
                        <LayoutDashboard className="w-4 h-4 mr-2" />
                        Dashboard
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/achievements" className="cursor-pointer flex items-center">
                        <Trophy className="w-4 h-4 mr-2" />
                        Achievements
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/flashcards" className="cursor-pointer flex items-center">
                        <Layers className="w-4 h-4 mr-2" />
                        Flashcards
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/discussions" className="cursor-pointer flex items-center">
                        <MessageSquare className="w-4 h-4 mr-2" />
                        Discussions
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/referrals" className="cursor-pointer flex items-center">
                        <Gift className="w-4 h-4 mr-2" />
                        Referrals
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/certificates" className="cursor-pointer flex items-center">
                        <Award className="w-4 h-4 mr-2" />
                        My Certificates
                      </Link>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">Account</DropdownMenuLabel>
                  <DropdownMenuGroup>
                    <DropdownMenuItem asChild>
                      <Link to="/account" className="cursor-pointer flex items-center">
                        <Settings className="w-4 h-4 mr-2" />
                        Manage Account
                      </Link>
                    </DropdownMenuItem>
                    {isAdmin && (
                      <DropdownMenuItem asChild>
                        <Link to="/admin" className="cursor-pointer flex items-center">
                          <Shield className="w-4 h-4 mr-2" />
                          Admin Dashboard
                        </Link>
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    onClick={() => setShowSignOutDialog(true)} 
                    className="cursor-pointer text-destructive"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Link to="/auth" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                  Sign in
                </Link>
                <Button asChild size="sm" trace className="rounded-md"><Link to="/auth?mode=signup">Get Started</Link></Button>
              </>
            )}

            <Button variant="ghost" size="icon"
              onClick={toggleTheme}
              className="p-2 rounded-full hover:bg-secondary transition-colors"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun className="w-5 h-5 text-muted-foreground" />
              ) : (
                <Moon className="w-5 h-5 text-muted-foreground" />
              )}
            </Button>

            {/* Notifications Bell */}
            {user && <NotificationsBell />}
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex lg:hidden items-center gap-2">
            <Button variant="ghost" size="icon"
              onClick={toggleTheme}
              className="p-2 rounded-full hover:bg-secondary transition-colors"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun className="w-5 h-5 text-muted-foreground" />
              ) : (
                <Moon className="w-5 h-5 text-muted-foreground" />
              )}
            </Button>
            <Button variant="ghost" size="icon"
              className="p-2 text-foreground"
              onClick={() => setIsOpen(!isOpen)}
              aria-label="Toggle menu"
              aria-expanded={isOpen}
              aria-controls="mobile-navigation"
            >
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isOpen && (
          <div id="mobile-navigation" className="lg:hidden py-4 border-t border-border animate-fade-up max-h-[70vh] overflow-y-auto">
            <div className="flex flex-col gap-2">
              {isAdmin && (
                <Button asChild variant="destructive" className="w-full flex items-center gap-2"><Link to="/admin" onClick={() => setIsOpen(false)}>
                    <Shield className="w-4 h-4" />
                    Admin Dashboard
                  </Link></Button>
              )}
              {mobileLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setIsOpen(false)}
                  className={`px-4 py-3 text-xs tracking-wide transition-colors duration-200 underline-offset-4 decoration-2 ${
                    isActive(link.path)
                      ? "font-bold text-primary underline decoration-primary bg-secondary"
                      : "font-medium text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {link.name}
                </Link>
              ))}
              <div className="flex flex-col gap-2 pt-4 border-t border-border">
                {user ? (
                  <>
                    <Button asChild variant="outline" className="w-full flex items-center gap-2"><Link to="/dashboard" onClick={() => setIsOpen(false)}>
                        <LayoutDashboard className="w-4 h-4" />
                        Dashboard
                      </Link></Button>
                    <Button asChild variant="outline" className="w-full flex items-center gap-2"><Link to="/achievements" onClick={() => setIsOpen(false)}>
                        <Trophy className="w-4 h-4" />
                        Achievements
                      </Link></Button>
                    <Button asChild variant="outline" className="w-full flex items-center gap-2"><Link to="/flashcards" onClick={() => setIsOpen(false)}>
                        <Layers className="w-4 h-4" />
                        Flashcards
                      </Link></Button>
                    <Button asChild variant="outline" className="w-full flex items-center gap-2"><Link to="/discussions" onClick={() => setIsOpen(false)}>
                        <MessageSquare className="w-4 h-4" />
                        Discussions
                      </Link></Button>
                    <Button asChild variant="outline" className="w-full flex items-center gap-2"><Link to="/referrals" onClick={() => setIsOpen(false)}>
                        <Gift className="w-4 h-4" />
                        Referrals
                      </Link></Button>
                    <Button asChild variant="outline" className="w-full flex items-center gap-2"><Link to="/certificates" onClick={() => setIsOpen(false)}>
                        <Award className="w-4 h-4" />
                        My Certificates
                      </Link></Button>
                    <Button asChild variant="outline" className="w-full flex items-center gap-2"><Link to="/account" onClick={() => setIsOpen(false)}>
                        <Settings className="w-4 h-4" />
                        Manage Account
                      </Link></Button>
                    {isAdmin && (
                      <Button asChild variant="outline" className="w-full flex items-center gap-2"><Link to="/admin" onClick={() => setIsOpen(false)}>
                          <Shield className="w-4 h-4" />
                          Admin Dashboard
                        </Link></Button>
                    )}
                    <Button
                      variant="ghost"
                      className="w-full text-destructive"
                      onClick={() => setShowSignOutDialog(true)}
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      Sign Out
                    </Button>
                  </>
                ) : (
                  <>
                    <Button asChild variant="outline" className="w-full"><Link to="/auth" onClick={() => setIsOpen(false)}>
                        Sign In
                      </Link></Button>
                    <Button asChild className="w-full"><Link to="/auth?mode=signup" onClick={() => setIsOpen(false)}>Get Started</Link></Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      {/* Sign Out Confirmation Dialog */}
      <AlertDialog open={showSignOutDialog} onOpenChange={setShowSignOutDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to sign out of your account?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSignOut} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Sign Out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </nav>
  );
};

export default Navbar;