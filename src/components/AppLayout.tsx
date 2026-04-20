import { ReactNode, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useLocation, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import AdminSidebar, { useSidebarSections } from "@/components/AdminSidebar";
import ApprenantSidebar, { useApprenantSections } from "@/components/apprenant/ApprenantSidebar";
import {
  Car, LogOut, BookOpen, Brain,
  LayoutDashboard, Users, BarChart3, Settings, ClipboardCheck, Bell,
  Layers, AlertTriangle, Shuffle, Shield, ShieldCheck, Award,
  Calendar, Menu, ChevronDown, ChevronRight,
  Building2,
} from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: ReactNode;
}

const formateurNav: NavItem[] = [
  { label: "Tableau de bord", href: "/formateur", icon: <LayoutDashboard className="w-5 h-5" /> },
  { label: "Apprenants", href: "/formateur/apprenants", icon: <Users className="w-5 h-5" /> },
  { label: "Corrections", href: "/formateur/corrections", icon: <ClipboardCheck className="w-5 h-5" /> },
];

// 4 quick-access shortcuts + Menu button for admin mobile
const adminMobileShortcuts: NavItem[] = [
  { label: "Accueil", href: "/admin", icon: <LayoutDashboard className="w-5 h-5" /> },
  { label: "Sessions", href: "/admin/sessions", icon: <Calendar className="w-5 h-5" /> },
  { label: "Stats", href: "/admin/stats", icon: <BarChart3 className="w-5 h-5" /> },
  { label: "Notifs", href: "/admin/notifications", icon: <Bell className="w-5 h-5" /> },
];

// Apprenant mobile: 4 shortcuts + Menu
const apprenantMobileShortcuts: NavItem[] = [
  { label: "Accueil", href: "/apprenant", icon: <LayoutDashboard className="w-5 h-5" /> },
  { label: "Modules", href: "/apprenant/modules", icon: <BookOpen className="w-5 h-5" /> },
  { label: "Quiz", href: "/apprenant/quiz", icon: <Shuffle className="w-5 h-5" /> },
  { label: "Examens", href: "/apprenant/examens", icon: <Brain className="w-5 h-5" /> },
];

const superAdminExtraNav = [
  { label: "Centres", href: "/platform/orgs", icon: <Building2 className="w-5 h-5" /> },
  { label: "Packs", href: "/platform/packs", icon: <Layers className="w-5 h-5" /> },
  { label: "Ops global", href: "/platform/ops", icon: <BarChart3 className="w-5 h-5" /> },
  { label: "Sécurité", href: "/admin/securite", icon: <ShieldCheck className="w-5 h-5" /> },
  { label: "Configuration", href: "/admin/configuration", icon: <Shield className="w-5 h-5" /> },
];

// ---------- Mobile drawers ----------

function MobileAdminDrawer({ onNavigate }: { onNavigate: () => void }) {
  const location = useLocation();
  const sections = useSidebarSections();
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of sections) init[s.title] = true;
    return init;
  });
  const [openParents, setOpenParents] = useState<Record<string, boolean>>({});
  const isActive = (href: string) => location.pathname === href;

  return (
    <nav className="flex-1 overflow-y-auto py-2 space-y-2">
      {sections.map((section) => {
        const isOpen = openSections[section.title] ?? true;
        return (
          <div key={section.title}>
            <button
              onClick={() => setOpenSections((prev) => ({ ...prev, [section.title]: !prev[section.title] }))}
              className="flex items-center gap-2 w-full px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
            >
              {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              {section.title}
            </button>
            {isOpen && (
              <div className="px-2 space-y-0.5">
                {section.items.map((item) => {
                  if (item.children) {
                    const parentOpen = openParents[item.label] ?? false;
                    const hasActiveChild = item.children.some((c) => isActive(c.href));
                    return (
                      <div key={item.label}>
                        <button
                          onClick={() => setOpenParents((prev) => ({ ...prev, [item.label]: !prev[item.label] }))}
                          className={cn(
                            "flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                            hasActiveChild ? "text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                          )}
                        >
                          {item.icon}
                          <span className="flex-1 text-left">{item.label}</span>
                          {parentOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                        {parentOpen && (
                          <div className="ml-4 pl-3 border-l border-border space-y-0.5 mt-0.5">
                            {item.children.map((child) => (
                              <Link
                                key={child.href}
                                to={child.href}
                                onClick={onNavigate}
                                className={cn(
                                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                                  isActive(child.href) ? "bg-accent text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                                )}
                              >
                                {child.icon}
                                <span>{child.label}</span>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return (
                    <Link
                      key={item.href}
                      to={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                        isActive(item.href) ? "bg-accent text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                    >
                      {item.icon}
                      <span className="flex-1">{item.label}</span>
                      {item.badge && item.badge > 0 && (
                        <span className="ml-auto inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold">
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function MobileApprenantDrawer({ onNavigate }: { onNavigate: () => void }) {
  const location = useLocation();
  const sections = useApprenantSections();
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of sections) {
      const hasActive = s.items.some((i) => !i.hidden && location.pathname === i.href);
      init[s.title] = hasActive || s.title === "Accueil" || s.title === "Parcours";
    }
    return init;
  });
  const isActive = (href: string) => location.pathname === href;

  return (
    <nav className="flex-1 overflow-y-auto py-2 space-y-1">
      {sections.map((section) => {
        const visibleItems = section.items.filter((i) => !i.hidden);
        if (visibleItems.length === 0) return null;
        const isOpen = openSections[section.title] ?? true;
        return (
          <div key={section.title}>
            <button
              onClick={() => setOpenSections((prev) => ({ ...prev, [section.title]: !prev[section.title] }))}
              className="flex items-center gap-2 w-full px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
            >
              {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              {section.title}
            </button>
            {isOpen && (
              <div className="px-2 space-y-0.5">
                {visibleItems.map((item) => (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                      isActive(item.href) ? "bg-accent text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {item.icon}
                    <span className="flex-1">{item.label}</span>
                    {item.badge && (
                      <span className={cn(
                        "ml-auto inline-flex items-center justify-center rounded-full text-[10px] font-bold shrink-0",
                        typeof item.badge === "string"
                          ? "px-1.5 h-5 bg-primary/10 text-primary"
                          : "min-w-[20px] h-5 px-1.5 bg-destructive text-destructive-foreground"
                      )}>
                        {typeof item.badge === "number" && item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

// ---------- Main Layout ----------

export default function AppLayout({ children }: { children: ReactNode }) {
  const { role, signOut, user } = useAuth();
  const location = useLocation();
  const unreadCount = useUnreadNotifications();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isAdmin = role === "admin" || role === "super_admin";
  const isApprenant = role === "apprenant";
  const isFormateur = role === "formateur";

  const roleName = role === "super_admin" ? "Super Admin" : role === "admin" ? "Direction" : role === "formateur" ? "Formateur" : "Apprenant";
  const notifRoute = isAdmin ? "/admin/notifications" : "/apprenant/notifications";

  // Mobile bottom nav items
  const mobileShortcuts = isAdmin
    ? adminMobileShortcuts
    : isApprenant
      ? apprenantMobileShortcuts
      : formateurNav;

  const showMobileMenu = isAdmin || isApprenant; // roles that get a "Menu" drawer

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      {isAdmin ? (
        <AdminSidebar
          signOut={signOut}
          roleName={roleName}
          extraNav={role === "super_admin" ? superAdminExtraNav : undefined}
        />
      ) : isApprenant ? (
        <ApprenantSidebar signOut={signOut} />
      ) : (
        <aside className="hidden md:flex flex-col w-64 bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
          <div className="p-5 border-b border-sidebar-border">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-sidebar-primary flex items-center justify-center">
                <Car className="w-5 h-5 text-sidebar-primary-foreground" />
              </div>
              <div className="flex-1">
                <h2 className="font-bold text-sm">Ecole T3P</h2>
                <p className="text-xs text-sidebar-foreground/60">{roleName}</p>
              </div>
              <Link to={notifRoute} className="relative">
                <Button variant="ghost" size="icon" className="h-8 w-8 text-sidebar-foreground/70 hover:text-sidebar-foreground">
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center font-bold">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </Button>
              </Link>
            </div>
          </div>
          <nav className="flex-1 p-3 space-y-1">
            {formateurNav.map((item) => {
              const active = location.pathname === item.href;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? "bg-sidebar-accent text-sidebar-primary"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="p-3 border-t border-sidebar-border">
            <Button
              variant="ghost"
              className="w-full justify-start text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
              onClick={signOut}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Déconnexion
            </Button>
          </div>
        </aside>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 border-b bg-card">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Car className="w-4 h-4 text-primary-foreground" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm block">T3P</span>
              <span className="text-[10px] text-muted-foreground block truncate">{roleName}</span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Link to={notifRoute} className="relative">
              <Button variant="ghost" size="icon">
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center font-bold">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Button>
            </Link>
            <Button variant="ghost" size="icon" onClick={signOut}>
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8 pb-20 md:pb-8 animate-fade-in">
          {children}
        </main>

        {/* Mobile Bottom Nav */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-card border-t flex justify-around py-2 z-50">
          {mobileShortcuts.slice(0, showMobileMenu ? 4 : 5).map((item) => {
            const active = location.pathname === item.href;
            return (
              <Link
                key={item.href}
                to={item.href}
                className={`flex flex-col items-center gap-0.5 px-2 py-1 text-xs ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                {item.icon}
                <span className="truncate max-w-[60px]">{item.label}</span>
              </Link>
            );
          })}

          {/* Menu drawer for admin & apprenant */}
          {showMobileMenu && (
            <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
              <SheetTrigger asChild>
                <button className="flex flex-col items-center gap-0.5 px-2 py-1 text-xs text-muted-foreground">
                  <Menu className="w-5 h-5" />
                  <span>Menu</span>
                </button>
              </SheetTrigger>
              <SheetContent side="bottom" className="h-[80vh] rounded-t-2xl p-0">
                <div className="flex flex-col h-full">
                  <div className="flex items-center justify-between p-4 border-b">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                        <Car className="w-4 h-4 text-primary-foreground" />
                      </div>
                      <div>
                        <h3 className="font-bold text-sm">Ecole T3P</h3>
                        <p className="text-xs text-muted-foreground">{roleName}</p>
                      </div>
                    </div>
                  </div>
                  {isAdmin ? (
                    <MobileAdminDrawer onNavigate={() => setDrawerOpen(false)} />
                  ) : (
                    <MobileApprenantDrawer onNavigate={() => setDrawerOpen(false)} />
                  )}
                  <div className="p-4 border-t">
                    <Button
                      variant="ghost"
                      className="w-full justify-start text-muted-foreground"
                      onClick={() => { setDrawerOpen(false); signOut(); }}
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      Déconnexion
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          )}

          {/* Formateur: show extra items normally */}
          {!showMobileMenu && mobileShortcuts.length > 5 && (() => {
            const item = mobileShortcuts[4];
            const active = location.pathname === item.href;
            return (
              <Link
                key={item.href}
                to={item.href}
                className={`flex flex-col items-center gap-0.5 px-2 py-1 text-xs ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                {item.icon}
                <span className="truncate max-w-[60px]">{item.label}</span>
              </Link>
            );
          })()}
        </nav>
      </div>
    </div>
  );
}
