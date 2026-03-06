import { ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useLocation, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import {
  Car, LogOut, BookOpen, FileText, Brain, MessageSquare, User,
  LayoutDashboard, Users, BarChart3, Settings, ClipboardCheck, Bell, GraduationCap,
  Layers, AlertTriangle, Shuffle, Shield, ShieldCheck, Award, Palette, ClipboardList, FolderOpen,
  Calendar, CheckSquare, Star, Building2
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: ReactNode;
}

const apprenantNav: NavItem[] = [
  { label: "Tableau de bord", href: "/apprenant", icon: <LayoutDashboard className="w-5 h-5" /> },
  { label: "Mes modules", href: "/apprenant/modules", icon: <BookOpen className="w-5 h-5" /> },
  { label: "Mes cours", href: "/apprenant/cours", icon: <BookOpen className="w-5 h-5" /> },
  { label: "Mes exercices", href: "/apprenant/exercices", icon: <FileText className="w-5 h-5" /> },
  { label: "Examens blancs", href: "/apprenant/examens", icon: <Brain className="w-5 h-5" /> },
  { label: "Quiz", href: "/apprenant/quiz", icon: <Shuffle className="w-5 h-5" /> },
  { label: "Erreurs", href: "/apprenant/erreurs", icon: <AlertTriangle className="w-5 h-5" /> },
  { label: "Flashcards", href: "/apprenant/flashcards", icon: <Layers className="w-5 h-5" /> },
  { label: "Badges", href: "/apprenant/badges", icon: <Award className="w-5 h-5" /> },
  { label: "Positionnement", href: "/apprenant/positionnement", icon: <ClipboardList className="w-5 h-5" /> },
  { label: "Documents", href: "/apprenant/documents", icon: <FolderOpen className="w-5 h-5" /> },
  { label: "Planning", href: "/apprenant/planning", icon: <Calendar className="w-5 h-5" /> },
  { label: "Évaluations", href: "/apprenant/evaluations", icon: <Star className="w-5 h-5" /> },
  { label: "Mon profil", href: "/apprenant/profil", icon: <User className="w-5 h-5" /> },
];

const formateurNav: NavItem[] = [
  { label: "Tableau de bord", href: "/formateur", icon: <LayoutDashboard className="w-5 h-5" /> },
  { label: "Apprenants", href: "/formateur/apprenants", icon: <Users className="w-5 h-5" /> },
  { label: "Corrections", href: "/formateur/corrections", icon: <ClipboardCheck className="w-5 h-5" /> },
];

const adminNav: NavItem[] = [
  { label: "Tableau de bord", href: "/admin", icon: <LayoutDashboard className="w-5 h-5" /> },
  { label: "Studio", href: "/admin/studio", icon: <Palette className="w-5 h-5" /> },
  { label: "Positionnement", href: "/admin/positionnement", icon: <ClipboardList className="w-5 h-5" /> },
  { label: "Documents", href: "/admin/documents", icon: <FolderOpen className="w-5 h-5" /> },
  { label: "Sessions", href: "/admin/sessions", icon: <Calendar className="w-5 h-5" /> },
  { label: "Émargement", href: "/admin/emargement", icon: <CheckSquare className="w-5 h-5" /> },
  { label: "Évaluations", href: "/admin/evaluations", icon: <Star className="w-5 h-5" /> },
  { label: "Utilisateurs", href: "/admin/utilisateurs", icon: <Users className="w-5 h-5" /> },
  { label: "Cours", href: "/admin/cours", icon: <BookOpen className="w-5 h-5" /> },
  { label: "Modules", href: "/admin/modules", icon: <BookOpen className="w-5 h-5" /> },
  { label: "Leçons", href: "/admin/lecons", icon: <FileText className="w-5 h-5" /> },
  { label: "Promotions", href: "/admin/promotions", icon: <GraduationCap className="w-5 h-5" /> },
  { label: "Statistiques", href: "/admin/stats", icon: <BarChart3 className="w-5 h-5" /> },
  { label: "Notifications", href: "/admin/notifications", icon: <Bell className="w-5 h-5" /> },
  { label: "Prospects", href: "/admin/prospects", icon: <Users className="w-5 h-5" /> },
  { label: "Mon centre", href: "/admin/centre", icon: <Building2 className="w-5 h-5" /> },
];

const superAdminNav: NavItem[] = [
  ...adminNav,
  { label: "Centres", href: "/platform/orgs", icon: <Building2 className="w-5 h-5" /> },
  { label: "Packs", href: "/platform/packs", icon: <Layers className="w-5 h-5" /> },
  { label: "Ops global", href: "/platform/ops", icon: <BarChart3 className="w-5 h-5" /> },
  { label: "Sécurité", href: "/admin/securite", icon: <ShieldCheck className="w-5 h-5" /> },
  { label: "Configuration", href: "/admin/configuration", icon: <Shield className="w-5 h-5" /> },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  const { role, signOut, user } = useAuth();
  const location = useLocation();
  const unreadCount = useUnreadNotifications();

  const navItems = role === "super_admin" ? superAdminNav : (role === "admin") ? adminNav : role === "formateur" ? formateurNav : apprenantNav;
  const roleName = role === "super_admin" ? "Super Admin" : role === "admin" ? "Direction" : role === "formateur" ? "Formateur" : "Apprenant";

  const notifRoute = role === "admin" || role === "super_admin" ? "/admin/notifications" : "/apprenant/notifications";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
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
            {/* Bell icon desktop sidebar */}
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
          {navItems.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.href}
                to={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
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

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 border-b bg-card">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Car className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-bold text-sm">T3P</span>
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

        <main className="flex-1 p-4 md:p-6 lg:p-8 animate-fade-in">
          {children}
        </main>

        {/* Mobile Bottom Nav */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-card border-t flex justify-around py-2 z-50">
          {navItems.slice(0, 5).map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.href}
                to={item.href}
                className={`flex flex-col items-center gap-0.5 px-2 py-1 text-xs ${
                  isActive ? "text-primary" : "text-muted-foreground"
                }`}
              >
                {item.icon}
                <span className="truncate max-w-[60px]">{item.label.split(" ").pop()}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
