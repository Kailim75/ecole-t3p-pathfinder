import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Brain, FileText, Layers, FolderOpen } from "lucide-react";
import StudioQCM from "@/components/studio/StudioQCM";
import StudioRevisionSheets from "@/components/studio/StudioRevisionSheets";
import StudioFlashcards from "@/components/studio/StudioFlashcards";
import StudioResources from "@/components/studio/StudioResources";

export default function AdminStudio() {
  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Studio pédagogique</h1>
          <p className="text-muted-foreground">Créer, éditer et publier les contenus de formation</p>
        </div>

        <Tabs defaultValue="qcm" className="w-full">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="qcm" className="gap-1.5">
              <Brain className="w-4 h-4" />
              QCM
            </TabsTrigger>
            <TabsTrigger value="fiches" className="gap-1.5">
              <FileText className="w-4 h-4" />
              Fiches
            </TabsTrigger>
            <TabsTrigger value="flashcards" className="gap-1.5">
              <Layers className="w-4 h-4" />
              Flashcards
            </TabsTrigger>
            <TabsTrigger value="resources" className="gap-1.5">
              <FolderOpen className="w-4 h-4" />
              Ressources
            </TabsTrigger>
          </TabsList>

          <TabsContent value="qcm"><StudioQCM /></TabsContent>
          <TabsContent value="fiches"><StudioRevisionSheets /></TabsContent>
          <TabsContent value="flashcards"><StudioFlashcards /></TabsContent>
          <TabsContent value="resources"><StudioResources /></TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
