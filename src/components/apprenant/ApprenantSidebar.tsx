import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { useApprenantNavVisibility } from "@/hooks/useApprenantNavVisibility";
import {
  Car, LogOut, BookOpen, FileText, Brain,
  User, LayoutDashboard, Bell, Award,
  Layers, AlertTriangle, Shuffle,
  FolderOpen, Calendar, Star,
  ChevronDown, ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ReactNode } from "react";

interface NavItem {
  label: string;
  href: string;
  icon: ReactNode;
  badge?: number | string | null;
  hidden?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

function useApprenantSections(): NavSection[] {
  const vis = useApprenantNavVisibility();

  return [
    {
      title: "Accueil",
      items: [
        { label: "Tableau de bord", href: "/apprenant", icon: <LayoutDashboard className="w-5 h-5" /> },
      ],
    },
    {
      title: "Parcours",
      items: [
        { label: "Modules", href: "/apprenant/modules", icon: <BookOpen className="w-5 h-5" /> },
        { label: "Positionnement", href: "/apprenant/positionnement", icon: <Star className="w-5 h-5" /> },
        { label: "Évaluations", href: "/apprenant/evaluations", icon: <Star className="w-5 h-5" /> },
      ],
    },
    {
      title: "Entraînement",
      items: [
        { label: "Quiz", href: "/apprenant/quiz", icon: <Shuffle className="w-5 h-5" />, badge: vis.newQuizCount > 0 ? "Nouveau" : null },
        { label: "Examens blancs", href: "/apprenant/examens", icon: <Brain className="w-5 h-5" />, badge: vis.newExamCount > 0 ? "Nouveau" : null },
        { label: "Mes erreurs", href: "/apprenant/erreurs", icon: <AlertTriangle className="w-5 h-5" />, hidden: !vis.showErrors, badge: vis.errorsCount > 0 ? vis.errorsCount : null },
        { label: "Flashcards", href: "/apprenant/flashcards", icon: <Layers className="w-5 h-5" />, hidden: !vis.showFlashcards },
      ],
    },
    {
      title: "Administratif",
      items: [
        { label: "Documents", href: "/apprenant/documents", icon: <FolderOpen className="w-5 h-5" /> },
        { label: "Planning", href: "/apprenant/planning", icon: <Calendar className="w-5 h-5" />, hidden: !vis.showPlanning },
        { label: "Certificats", href: "/apprenant/certificats", icon: <Award className="w-5 h-5" />, hidden: !vis.showCertificats },
      ],
    },
    {
      title: "Compte",
      items: [
        { label: "Mon profil", href: "/apprenant/profil", icon: <User className="w-5 h-5" /> },
        ...(vis.showBadges ? [{ label: "Badges", href: "/apprenant/badges", icon: <Award className="w-5 h-5" /> }] : []),
      ],
    },
  ];
}

interface ApprenantSidebarProps {
  signOut: () => Promise<void>;
  compact?: boolean;
}

export default function ApprenantSidebar({ signOut, compact = false }: ApprenantSidebarProps) {
  const location = useLocation();
  const unreadCount = useUnreadNotifications();
  const sections = useApprenantSections();

  // Auto-open section containing active route
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of sections) {
      const hasActive = s.items.some((i) => !i.hidden && location.pathname === i.href);
      // Only open section with active route or Accueil by default — reduces cognitive load
      init[s.title] = hasActive || s.title === "Accueil";
    }
    return init;
  });

  const isActive = (href: string) => location.pathname === href;
  const toggleSection = (title: string) =>
    setOpenSections((prev) => ({ ...prev, [title]: !prev[title] }));

  return (
    <aside className={cn(
      "hidden md:flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all",
      compact ? "w-16" : "w-64"
    )}>
      {/* Header */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-sidebar-primary flex items-center justify-center shrink-0">
            <Car className="w-5 h-5 text-sidebar-primary-foreground" />
          </div>
          {!compact && (
            <div className="flex-1 min-w-0">
              <h2 className="font-bold text-sm truncate">Ecole T3P</h2>
              <p className="text-xs text-sidebar-foreground/60">Apprenant</p>
            </div>
          )}
          {!compact && (
            <Link to="/apprenant/notifications" className="relative shrink-0">
              <Button variant="ghost" size="icon" className="h-8 w-8 text-sidebar-foreground/70 hover:text-sidebar-foreground">
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center font-bold">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Nav sections */}
      <TooltipProvider delayDuration={0}>
        <nav className="flex-1 overflow-y-auto py-2 space-y-1">
          {sections.map((section) => {
            const visibleItems = section.items.filter((i) => !i.hidden);
            if (visibleItems.length === 0) return null;

            const isOpen = openSections[section.title] ?? true;

            if (compact) {
              return (
                <div key={section.title} className="px-2 space-y-0.5">
                  {visibleItems.map((item) => (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>
                        <Link
                          to={item.href}
                          className={cn(
                            "flex items-center justify-center w-full h-10 rounded-lg transition-colors relative",
                            isActive(item.href)
                              ? "bg-sidebar-accent text-sidebar-primary"
                              : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                          )}
                        >
                          {item.icon}
                          {item.badge && (
                            <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-destructive" />
                          )}
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent side="right" className="font-medium">
                        {item.label}
                        {item.badge && typeof item.badge === "string" && (
                          <span className="ml-1 text-xs text-destructive">({item.badge})</span>
                        )}
                      </TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              );
            }

            return (
              <div key={section.title}>
                <button
                  onClick={() => toggleSection(section.title)}
                  className="flex items-center gap-2 w-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50 hover:text-sidebar-foreground/80 transition-colors"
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
                        className={cn(
                          "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                          isActive(item.href)
                            ? "bg-sidebar-accent text-sidebar-primary"
                            : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                        )}
                      >
                        {item.icon}
                        <span className="flex-1 truncate">{item.label}</span>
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
      </TooltipProvider>

      {/* Footer */}
      <div className="p-3 border-t border-sidebar-border">
        {compact ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="w-full text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                onClick={signOut}
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Déconnexion</TooltipContent>
          </Tooltip>
        ) : (
          <Button
            variant="ghost"
            className="w-full justify-start text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
            onClick={signOut}
          >
            <LogOut className="w-4 h-4 mr-2" />
            Déconnexion
          </Button>
        )}
      </div>
    </aside>
  );
}

// Export sections hook for mobile drawer reuse
export { useApprenantSections };
