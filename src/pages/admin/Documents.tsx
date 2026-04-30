import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Wand2, BarChart3, History, ClipboardCheck, ArrowRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import DocTemplatesTab from "@/components/documents/DocTemplatesTab";
import DocGenerateTab from "@/components/documents/DocGenerateTab";
import DocTrackingTab from "@/components/documents/DocTrackingTab";
import { DocumentJobsPanel } from "@/components/documents/DocumentJobsPanel";
import { ChecklistAdminPanel } from "@/components/documents/ChecklistAdminPanel";
import { useDocumentKPIs } from "@/hooks/useDocumentKPIs";
import { useState } from "react";

const kpiConfig = [
  { key: "toTreat" as const, label: "À traiter", accent: false },
  { key: "rejected" as const, label: "Rejetés", accent: true, tone: "destructive" as const },
  { key: "generatedToday" as const, label: "Générés aujourd'hui", accent: false },
  { key: "failed" as const, label: "Échecs récents", accent: true, tone: "warning" as const },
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
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Templates, génération et suivi des documents de formation</p>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpiConfig.map(({ key, label, accent, tone }) => {
            const value = kpis[key];
            const showAccent = accent && typeof value === "number" && value > 0;
            const toneClass = tone === "destructive" ? "text-destructive" : tone === "warning" ? "text-warning" : "";
            return (
              <Card
                key={key}
                className={`border shadow-none transition-colors ${showAccent ? (tone === "destructive" ? "border-destructive/40" : "border-warning/40") : "border-border/50 hover:border-border"}`}
              >
                <CardContent className="py-4 px-4">
                  <p className="text-xs font-medium text-muted-foreground">{label}</p>
                  {kpis.loading ? (
                    <Skeleton className="h-7 w-12 mt-2" />
                  ) : (
                    <p className={`text-2xl font-semibold tabular-nums mt-1 ${showAccent ? toneClass : ""}`}>{value}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Priority Actions */}
        {priorityActions.length > 0 && (
          <Card className="border border-border/50 shadow-none">
            <CardContent className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">Actions prioritaires</p>
              <div className="flex flex-wrap gap-2">
                {priorityActions.map((action, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveTab(action.tab)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-card border border-border hover:bg-muted/50 transition-colors group"
                  >
                    {action.label}
                    <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-foreground transition-colors" />
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList>
            <TabsTrigger value="templates" className="gap-1.5"><FileText className="w-4 h-4" />Templates</TabsTrigger>
            <TabsTrigger value="generate" className="gap-1.5"><Wand2 className="w-4 h-4" />Générer</TabsTrigger>
            <TabsTrigger value="checklist" className="gap-1.5">
              <ClipboardCheck className="w-4 h-4" />Pièces apprenants
              {kpis.toTreat > 0 && (
                <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-warning text-warning-foreground text-[10px] font-bold">
                  {kpis.toTreat}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="tracking" className="gap-1.5"><BarChart3 className="w-4 h-4" />Suivi</TabsTrigger>
            <TabsTrigger value="history" className="gap-1.5"><History className="w-4 h-4" />Historique</TabsTrigger>
          </TabsList>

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
