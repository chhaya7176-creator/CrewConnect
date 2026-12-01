import { Link, useNavigate } from "react-router-dom";
import { Anchor, Home, LayoutDashboard, LogOut, LogIn, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";

export const Navbar = ({ onLogin, loginDisabled = false, hideHome = false }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header
      className="sticky top-0 z-40 backdrop-blur-xl bg-[#12131A]/70 border-b border-white/10"
      data-testid="navbar"
    >
      <div className="max-w-[1600px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 group" data-testid="nav-logo">
          <div className="w-9 h-9 rounded-lg bg-[#FF5A00] flex items-center justify-center group-hover:-translate-y-0.5 transition-transform">
            <Anchor className="w-5 h-5 text-white" strokeWidth={2.5} />
          </div>
          <div className="leading-tight text-center">
            <div className="font-heading font-extrabold text-lg tracking-tight whitespace-nowrap text-white" data-testid="brand-name">CrewingConnect</div>
            <div className="text-[11px] font-semibold text-[#3B9AC4]" data-testid="brand-tagline">Smart Crewing</div>
            <div className="hidden sm:inline-block mt-0.5 px-2 rounded-full bg-[#3AAFA9] text-white text-[8px] font-bold tracking-widest uppercase leading-[14px]">Crew · Match · Sail</div>
          </div>
        </Link>

        <div className="flex items-center gap-1 sm:gap-2">
          {!hideHome && (
            <Button
              variant="ghost"
              className="text-[#F3F4F6] hover:bg-white/5 hover:text-white gap-2 px-2.5 sm:px-4"
              onClick={() => navigate("/")}
              data-testid="nav-home-btn"
              aria-label="Home"
            >
              <Home className="w-4 h-4" /> <span className="hidden sm:inline">Home</span>
            </Button>
          )}
          <Link to="/privacy" className="text-xs text-[#8A8F9E] hover:text-white transition-colors mr-1 hidden sm:inline" data-testid="nav-privacy-link">Privacy</Link>
          {user ? (
            <>
              {user.is_admin && (
                <Button
                  variant="ghost"
                  className="text-[#DFFF00] hover:bg-white/5 hover:text-[#DFFF00] gap-2"
                  onClick={() => navigate("/admin")}
                  data-testid="nav-admin-btn"
                >
                  <ShieldCheck className="w-4 h-4" /> Admin
                </Button>
              )}
              {!user.is_admin && (
                <Button
                  variant="ghost"
                  className="text-[#F3F4F6] hover:bg-white/5 hover:text-white gap-2"
                  onClick={() => navigate("/dashboard")}
                  data-testid="nav-dashboard-btn"
                >
                  <LayoutDashboard className="w-4 h-4" /> Dashboard
                </Button>
              )}
              <Button
                variant="ghost"
                className="text-[#8A8F9E] hover:bg-white/5 hover:text-white gap-2"
                onClick={logout}
                data-testid="nav-logout-btn"
              >
                <LogOut className="w-4 h-4" /> Logout
              </Button>
            </>
          ) : (
            <Button
              className="bg-[#FF5A00] hover:bg-[#E04F00] text-white rounded-full gap-2 hover:-translate-y-0.5 transition-transform disabled:opacity-40"
              onClick={onLogin}
              disabled={loginDisabled}
              title={loginDisabled ? "Finish or leave registration first (use Back to Home)" : undefined}
              data-testid="nav-login-btn"
            >
              <LogIn className="w-4 h-4" /> Login
            </Button>
          )}
        </div>
      </div>
    </header>
  );
};
