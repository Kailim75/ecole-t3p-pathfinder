import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Wand2, BarChart3, History, ClipboardCheck, Inbox, XCircle, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import DocTemplatesTab from "@/components/documents/DocTemplatesTab";
import DocGenerateTab from "@/components/documents/DocGenerateTab";
import DocTrackingTab from "@/components/documents/DocTrackingTab";
import { DocumentJobsPanel } from "@/components/documents/DocumentJobsPanel";
import { ChecklistAdminPanel } from "@/components/documents/ChecklistAdminPanel";
import { useDocumentKPIs } from "@/hooks/useDocumentKPIs";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";

const kpiConfig = [
  { key: "toTreat" as const, label: "À traiter", icon: Inbox, color: "text-secondary", bg: "bg-secondary/10", ring: "ring-secondary/20" },
  { key: "rejected" as const, label: "Rejetés", icon: XCircle, color: "text-destructive", bg: "bg-destructive/10", ring: "ring-destructive/20" },
  { key: "generatedToday" as const, label: "Générés aujourd'hui", icon: CheckCircle2, color: "text-success", bg: "bg-success/10", ring: "ring-success/20" },
  { key: "failed" as const, label: "Échecs récents", icon: AlertTriangle, color: "text-warning", bg: "bg-warning/10", ring: "ring-warning/20" },
];

export default function AdminDocuments() {
  const kpis = useDocumentKPIs();
  const [activeTab, setActiveTab] = useState("templates");

  const priorityActions = [
    kpis.toTreat > 0 && { label: `${kpis.toTreat} pièce(s) à valider`, tab: "checklist", variant: "secondary" as const },
    kpis.failed > 0 && { label: `${kpis.failed} échec(s) à relancer`, tab: "generate", variant: "destructive" as const },
    kpis.rejected > 0 && { label: `${kpis.rejected} document(s) rejeté(s)`, tab: "checklist", variant: "outline" as const },
  ].filter(Boolean) as { label: string; tab: string; variant: "secondary" | "destructive" | "outline" }[];

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Premium Header */}
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">Gestion documentaire</h1>
            </div>
            <p className="text-sm text-muted-foreground ml-[46px]">Templates, génération et suivi des documents de formation</p>
          </div>
          <Badge variant="outline" className="text-xs font-medium text-muted-foreground self-start sm:self-auto">
            Cockpit documentaire
          </Badge>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpiConfig.map(({ key, label, icon: Icon, color, bg, ring }) => (
            <Card key={key} className={`relative overflow-hidden border ring-1 ${ring} shadow-sm hover:shadow-md transition-shadow`}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center`}>
                    <Icon className={`w-4 h-4 ${color}`} />
                  </div>
                  {kpis.loading ? (
                    <Skeleton className="h-7 w-10" />
                  ) : (
                    <span className={`text-2xl font-bold tabular-nums ${color}`}>{kpis[key]}</span>
                  )}
                </div>
                <p className="text-xs font-medium text-muted-foreground">{label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Priority Actions */}
        {priorityActions.length > 0 && (
          <Card className="border-dashed border-secondary/30 bg-secondary/5">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2.5">
                <div className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
                <span className="text-xs font-semibold uppercase tracking-wider text-secondary">Actions prioritaires</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {priorityActions.map((action, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveTab(action.tab)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-card border border-border hover:border-secondary/40 hover:bg-secondary/5 transition-all group"
                  >
                    {action.label}
                    <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-secondary transition-colors" />
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="border-b border-border">
            <TabsList className="bg-transparent p-0 h-auto gap-0">
              {[
                { value: "templates", icon: FileText, label: "Template Studio" },
                { value: "generate", icon: Wand2, label: "Générer" },
                { value: "checklist", icon: ClipboardCheck, label: "Pièces apprenants", count: kpis.toTreat },
                { value: "tracking", icon: BarChart3, label: "Suivi" },
                { value: "history", icon: History, label: "Historique" },
              ].map(({ value, icon: Icon, label, count }) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="relative rounded-none border-b-2 border-transparent px-4 py-2.5 text-sm font-medium text-muted-foreground data-[state=active]:border-primary data-[state=active]:text-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none hover:text-foreground/80 transition-colors gap-1.5"
                >
                  <Icon className="w-4 h-4" />
                  {label}
                  {count !== undefined && count > 0 && (
                    <span className="ml-1 inline-flex items-center justify-center w-5 h-5 rounded-full bg-secondary text-secondary-foreground text-[10px] font-bold">
                      {count}
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <div className="pt-5">
            <TabsContent value="templates" className="mt-0"><DocTemplatesTab /></TabsContent>
            <TabsContent value="generate" className="mt-0"><DocGenerateTab /></TabsContent>
            <TabsContent value="checklist" className="mt-0"><ChecklistAdminPanel /></TabsContent>
            <TabsContent value="tracking" className="mt-0"><DocTrackingTab /></TabsContent>
            <TabsContent value="history" className="mt-0">
              <DocumentJobsPanel title="Historique des générations" contextType="org" />
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </AppLayout>
  );
}
