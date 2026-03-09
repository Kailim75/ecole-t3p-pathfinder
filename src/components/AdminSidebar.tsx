import { ReactNode, useState, useEffect } from "react";
import { useLocation, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { useFailedDocJobsCount } from "@/hooks/useFailedDocJobsCount";
import { usePendingChecklistCount } from "@/hooks/usePendingChecklistCount";
import {
  Car, LogOut, BookOpen, FileText, FolderOpen, Palette,
  LayoutDashboard, Users, BarChart3, Bell, GraduationCap,
  ClipboardList, Calendar, CheckSquare, Star, Building2,
  ChevronDown, ChevronRight, PanelLeftClose, PanelLeft, Route,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface SidebarItem {
  label: string;
  href: string;
  icon: ReactNode;
  badge?: number;
  children?: SidebarItem[];
}

export interface SidebarSection {
  title: string;
  defaultOpen: boolean;
  items: SidebarItem[];
}

const COMPACT_KEY = "sidebar_compact";

export function useSidebarSections(): SidebarSection[] {
  const unreadCount = useUnreadNotifications();
  const failedDocs = useFailedDocJobsCount();
  const pendingDocs = usePendingChecklistCount();

  return [
    {
      title: "Pilotage",
      defaultOpen: true,
      items: [
        { label: "Tableau de bord", href: "/admin", icon: <LayoutDashboard className="w-5 h-5 shrink-0" /> },
        { label: "Résultats", href: "/admin/resultats", icon: <BarChart3 className="w-5 h-5 shrink-0" /> },
        { label: "Certificats", href: "/admin/certificats", icon: <GraduationCap className="w-5 h-5 shrink-0" /> },
        { label: "Statistiques", href: "/admin/stats", icon: <BarChart3 className="w-5 h-5 shrink-0" /> },
        {
          label: "Notifications",
          href: "/admin/notifications",
          icon: <Bell className="w-5 h-5 shrink-0" />,
          badge: unreadCount > 0 ? unreadCount : undefined,
        },
      ],
    },
    {
      title: "Pédagogie",
      defaultOpen: true,
      items: [
        {
          label: "Parcours",
          href: "#parcours",
          icon: <Route className="w-5 h-5 shrink-0" />,
          children: [
            { label: "Modules", href: "/admin/modules", icon: <BookOpen className="w-5 h-5 shrink-0" /> },
            { label: "Leçons", href: "/admin/lecons", icon: <FileText className="w-5 h-5 shrink-0" /> },
          ],
        },
        { label: "Import IA", href: "/admin/import", icon: <Sparkles className="w-5 h-5 shrink-0" /> },
        { label: "Positionnement", href: "/admin/positionnement", icon: <ClipboardList className="w-5 h-5 shrink-0" /> },
        { label: "Évaluations", href: "/admin/evaluations", icon: <Star className="w-5 h-5 shrink-0" /> },
      ],
    },
    {
      title: "Exploitation",
      defaultOpen: false,
      items: [
        { label: "Sessions", href: "/admin/sessions", icon: <Calendar className="w-5 h-5 shrink-0" /> },
        { label: "Émargement", href: "/admin/emargement", icon: <CheckSquare className="w-5 h-5 shrink-0" /> },
        {
          label: "Documents",
          href: "/admin/documents",
          icon: <FolderOpen className="w-5 h-5 shrink-0" />,
          badge: (failedDocs + pendingDocs) > 0 ? (failedDocs + pendingDocs) : undefined,
        },
      ],
    },
    {
      title: "CRM",
      defaultOpen: false,
      items: [
        { label: "Prospects", href: "/admin/prospects", icon: <Users className="w-5 h-5 shrink-0" /> },
        { label: "Promotions", href: "/admin/promotions", icon: <GraduationCap className="w-5 h-5 shrink-0" /> },
        { label: "Utilisateurs", href: "/admin/utilisateurs", icon: <Users className="w-5 h-5 shrink-0" /> },
      ],
    },
    {
      title: "Paramètres",
      defaultOpen: false,
      items: [
        { label: "Paramètres centre", href: "/admin/centre", icon: <Building2 className="w-5 h-5 shrink-0" /> },
        { label: "État plateforme", href: "/admin/etat-plateforme", icon: <ClipboardList className="w-5 h-5 shrink-0" /> },
        { label: "Template Studio", href: "/admin/studio", icon: <Palette className="w-5 h-5 shrink-0" /> },
      ],
    },
  ];
}

function getAllHrefs(sections: SidebarSection[]): string[] {
  const hrefs: string[] = [];
  for (const s of sections) {
    for (const item of s.items) {
      if (item.children) {
        for (const child of item.children) hrefs.push(child.href);
      } else {
        hrefs.push(item.href);
      }
    }
  }
  return hrefs;
}

function findActiveSection(sections: SidebarSection[], pathname: string): string | null {
  for (const s of sections) {
    for (const item of s.items) {
      if (item.href === pathname) return s.title;
      if (item.children?.some((c) => c.href === pathname)) return s.title;
    }
  }
  return null;
}

function findActiveParent(sections: SidebarSection[], pathname: string): string | null {
  for (const s of sections) {
    for (const item of s.items) {
      if (item.children?.some((c) => c.href === pathname)) return item.label;
    }
  }
  return null;
}

interface BadgeCountProps {
  count: number;
}
function BadgeCount({ count }: BadgeCountProps) {
  return (
    <span className="ml-auto inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export default function AdminSidebar({ signOut, roleName, extraNav }: {
  signOut: () => void;
  roleName: string;
  extraNav?: { label: string; href: string; icon: ReactNode }[];
}) {
  const location = useLocation();
  const pathname = location.pathname;
  const sections = useSidebarSections();

  // Compact mode
  const [compact, setCompact] = useState(() => {
    try { return localStorage.getItem(COMPACT_KEY) === "true"; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem(COMPACT_KEY, String(compact)); } catch {}
  }, [compact]);

  // Open sections state - auto-open section with active item
  const activeSection = findActiveSection(sections, pathname);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of sections) {
      init[s.title] = s.defaultOpen || s.title === activeSection;
    }
    return init;
  });

  // Auto-open active section on route change
  useEffect(() => {
    if (activeSection) {
      setOpenSections((prev) => ({ ...prev, [activeSection]: true }));
    }
  }, [activeSection]);

  // Open parent items (Parcours)
  const activeParent = findActiveParent(sections, pathname);
  const [openParents, setOpenParents] = useState<Record<string, boolean>>(() =>
    activeParent ? { [activeParent]: true } : {}
  );
  useEffect(() => {
    if (activeParent) {
      setOpenParents((prev) => ({ ...prev, [activeParent]: true }));
    }
  }, [activeParent]);

  const toggleSection = (title: string) => {
    setOpenSections((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const toggleParent = (label: string) => {
    setOpenParents((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const isActive = (href: string) => pathname === href;

  const renderItem = (item: SidebarItem, depth = 0) => {
    // Item with children (e.g. Parcours)
    if (item.children) {
      const isParentOpen = openParents[item.label] ?? false;
      const hasActiveChild = item.children.some((c) => isActive(c.href));

      if (compact) {
        // In compact mode, show children as individual icons
        return item.children.map((child) => renderItem(child, depth));
      }

      return (
        <div key={item.label}>
          <button
            onClick={() => toggleParent(item.label)}
            className={cn(
              "flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm font-medium transition-colors",
              hasActiveChild
                ? "text-sidebar-primary"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            )}
            aria-expanded={isParentOpen}
            aria-label={item.label}
          >
            {item.icon}
            <span className="flex-1 text-left">{item.label}</span>
            {isParentOpen ? (
              <ChevronDown className="w-4 h-4 shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 shrink-0" />
            )}
          </button>
          {isParentOpen && (
            <div className="ml-4 pl-3 border-l border-sidebar-border space-y-0.5 mt-0.5">
              {item.children.map((child) => renderItem(child, depth + 1))}
            </div>
          )}
        </div>
      );
    }

    // Regular item
    const active = isActive(item.href);

    if (compact) {
      return (
        <Tooltip key={item.href}>
          <TooltipTrigger asChild>
            <Link
              to={item.href}
              className={cn(
                "flex items-center justify-center w-10 h-10 rounded-lg transition-colors mx-auto relative",
                active
                  ? "bg-sidebar-accent text-sidebar-primary"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              )}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
            >
              {item.icon}
              {item.badge && item.badge > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[9px] flex items-center justify-center font-bold">
                  {item.badge > 9 ? "9+" : item.badge}
                </span>
              )}
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right" className="font-medium">
            {item.label}
            {item.badge && item.badge > 0 && ` (${item.badge})`}
          </TooltipContent>
        </Tooltip>
      );
    }

    return (
      <Link
        key={item.href}
        to={item.href}
        className={cn(
          "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
          active
            ? "bg-sidebar-accent text-sidebar-primary"
            : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
        )}
        aria-current={active ? "page" : undefined}
      >
        {item.icon}
        <span className="flex-1">{item.label}</span>
        {item.badge && item.badge > 0 && <BadgeCount count={item.badge} />}
      </Link>
    );
  };

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          "hidden md:flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-[width] duration-200 ease-linear",
          compact ? "w-[4.5rem]" : "w-64"
        )}
      >
        {/* Header */}
        <div className="p-4 border-b border-sidebar-border">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sidebar-primary flex items-center justify-center shrink-0">
              <Car className="w-5 h-5 text-sidebar-primary-foreground" />
            </div>
            {!compact && (
              <div className="flex-1 min-w-0">
                <h2 className="font-bold text-sm truncate">Ecole T3P</h2>
                <p className="text-xs text-sidebar-foreground/60 truncate">{roleName}</p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-2" aria-label="Navigation principale">
          {sections.map((section) => {
            const isOpen = openSections[section.title] ?? section.defaultOpen;

            if (compact) {
              // In compact mode, show all items as icons without section headers
              return (
                <div key={section.title} className="space-y-1 px-2 py-1">
                  {section.items.map((item) => renderItem(item))}
                </div>
              );
            }

            return (
              <div key={section.title} className="mb-1">
                <button
                  onClick={() => toggleSection(section.title)}
                  className="flex items-center gap-2 w-full px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50 hover:text-sidebar-foreground/70 transition-colors"
                  aria-expanded={isOpen}
                  aria-label={`Section ${section.title}`}
                >
                  {isOpen ? (
                    <ChevronDown className="w-3 h-3 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3 h-3 shrink-0" />
                  )}
                  {section.title}
                </button>
                {isOpen && (
                  <div className="px-2 space-y-0.5">
                    {section.items.map((item) => renderItem(item))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Extra nav items (super admin) */}
          {extraNav && extraNav.length > 0 && (
            <div className="mb-1">
              {!compact && (
                <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
                  Plateforme
                </div>
              )}
              <div className={cn(compact ? "space-y-1 px-2" : "px-2 space-y-0.5")}>
                {extraNav.map((item) => {
                  const active = isActive(item.href);
                  if (compact) {
                    return (
                      <Tooltip key={item.href}>
                        <TooltipTrigger asChild>
                          <Link
                            to={item.href}
                            className={cn(
                              "flex items-center justify-center w-10 h-10 rounded-lg transition-colors mx-auto",
                              active
                                ? "bg-sidebar-accent text-sidebar-primary"
                                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                            )}
                            aria-label={item.label}
                          >
                            {item.icon}
                          </Link>
                        </TooltipTrigger>
                        <TooltipContent side="right">{item.label}</TooltipContent>
                      </Tooltip>
                    );
                  }
                  return (
                    <Link
                      key={item.href}
                      to={item.href}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                        active
                          ? "bg-sidebar-accent text-sidebar-primary"
                          : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                      )}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        {/* Footer */}
        <div className="border-t border-sidebar-border p-2 space-y-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size={compact ? "icon" : "default"}
                className={cn(
                  "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent",
                  compact ? "w-10 h-10 mx-auto" : "w-full justify-start"
                )}
                onClick={() => setCompact(!compact)}
                aria-label={compact ? "Agrandir la sidebar" : "Réduire la sidebar"}
              >
                {compact ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4 mr-2" />}
                {!compact && <span>Réduire</span>}
              </Button>
            </TooltipTrigger>
            {compact && <TooltipContent side="right">Agrandir</TooltipContent>}
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size={compact ? "icon" : "default"}
                className={cn(
                  "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent",
                  compact ? "w-10 h-10 mx-auto" : "w-full justify-start"
                )}
                onClick={signOut}
                aria-label="Déconnexion"
              >
                <LogOut className={cn("w-4 h-4", !compact && "mr-2")} />
                {!compact && <span>Déconnexion</span>}
              </Button>
            </TooltipTrigger>
            {compact && <TooltipContent side="right">Déconnexion</TooltipContent>}
          </Tooltip>
        </div>
      </aside>
    </TooltipProvider>
  );
}
