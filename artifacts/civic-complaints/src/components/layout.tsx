import { Link, useLocation } from "wouter";
import { AlertCircle, LayoutDashboard, PlusCircle, Droplets, LogIn, LogOut, User, ClipboardList } from "lucide-react";
import { useAuth } from "@workspace/replit-auth-web";
import { Button } from "@/components/ui/button";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, isLoading, isAuthenticated, login, logout } = useAuth();

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/complaints", label: "All Complaints", icon: AlertCircle },
    { href: "/complaints/new", label: "Submit Issue", icon: PlusCircle },
    ...(isAuthenticated ? [{ href: "/my-complaints", label: "My Reports", icon: ClipboardList }] : []),
  ];

  return (
    <div className="flex min-h-screen bg-background text-foreground font-mono">
      {/* Sidebar */}
      <aside className="w-64 flex flex-col border-r border-border bg-card">
        <div className="p-6 flex items-center gap-3 border-b border-border">
          <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-primary-foreground">
            <Droplets size={18} />
          </div>
          <div>
            <h1 className="font-bold text-sm leading-tight tracking-tight">CivicFlow</h1>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Smart City v1.0</p>
          </div>
        </div>

        <nav className="flex-1 p-4 flex flex-col gap-2">
          <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2 px-2">Navigation</div>
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            const Icon = item.icon;
            
            return (
              <Link 
                key={item.href} 
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                  isActive 
                    ? "bg-primary/10 text-primary font-medium" 
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                <Icon size={16} />
                <span className="text-sm">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border mt-auto space-y-2">
          {!isLoading && (
            isAuthenticated ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-secondary/50">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center shrink-0 overflow-hidden">
                    {user?.profileImageUrl ? (
                      <img src={user.profileImageUrl} alt="" className="w-6 h-6 rounded-full object-cover" />
                    ) : (
                      <User size={12} className="text-primary" />
                    )}
                  </div>
                  <span className="text-xs text-foreground truncate">
                    {user?.firstName || user?.email || "User"}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start text-muted-foreground hover:text-foreground"
                  onClick={logout}
                >
                  <LogOut size={14} className="mr-2" />
                  <span className="text-sm">Log out</span>
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start border-primary/30 text-primary hover:bg-primary/10"
                onClick={login}
              >
                <LogIn size={14} className="mr-2" />
                <span className="text-sm">Log in</span>
              </Button>
            )
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 border-b border-border flex items-center px-6 bg-card shrink-0">
          <div className="flex-1">
            <span className="text-sm font-semibold text-primary tracking-wide">CivicFlow</span>
            <span className="text-xs text-muted-foreground ml-2">Public Complaint Prioritization</span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
              <span className="text-muted-foreground">System Online</span>
            </div>
          </div>
        </header>
        
        <div className="flex-1 overflow-auto p-6 bg-background">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
