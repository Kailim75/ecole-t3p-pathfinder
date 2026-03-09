import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Wand2, BarChart3, History, ClipboardCheck } from "lucide-react";
import DocTemplatesTab from "@/components/documents/DocTemplatesTab";
import DocGenerateTab from "@/components/documents/DocGenerateTab";
import DocTrackingTab from "@/components/documents/DocTrackingTab";
import { DocumentJobsPanel } from "@/components/documents/DocumentJobsPanel";
import { ChecklistAdminPanel } from "@/components/documents/ChecklistAdminPanel";

export default function AdminDocuments() {
  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Gestion documentaire</h1>
          <p className="text-muted-foreground">Templates, génération et suivi des documents de formation</p>
        </div>

        <Tabs defaultValue="templates" className="w-full">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="templates" className="gap-1.5">
              <FileText className="w-4 h-4" />
              Template Studio
            </TabsTrigger>
            <TabsTrigger value="generate" className="gap-1.5">
              <Wand2 className="w-4 h-4" />
              Générer
            </TabsTrigger>
            <TabsTrigger value="checklist" className="gap-1.5">
              <ClipboardCheck className="w-4 h-4" />
              Pièces apprenants
            </TabsTrigger>
            <TabsTrigger value="tracking" className="gap-1.5">
              <BarChart3 className="w-4 h-4" />
              Suivi
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-1.5">
              <History className="w-4 h-4" />
              Historique
            </TabsTrigger>
          </TabsList>

          <TabsContent value="templates"><DocTemplatesTab /></TabsContent>
          <TabsContent value="generate"><DocGenerateTab /></TabsContent>
          <TabsContent value="checklist"><ChecklistAdminPanel /></TabsContent>
          <TabsContent value="tracking"><DocTrackingTab /></TabsContent>
          <TabsContent value="history">
            <DocumentJobsPanel
              title="Historique des générations (Template Studio)"
              contextType="org"
            />
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
