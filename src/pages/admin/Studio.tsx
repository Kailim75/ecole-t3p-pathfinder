import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Brain, FileText, Layers, FolderOpen, CheckCircle2, Clock, ArchiveIcon } from "lucide-react";
import StudioQCM from "@/components/studio/StudioQCM";
import StudioRevisionSheets from "@/components/studio/StudioRevisionSheets";
import StudioFlashcards from "@/components/studio/StudioFlashcards";
import StudioResources from "@/components/studio/StudioResources";

interface ContentStats {
  qcm: { total: number; published: number; draft: number };
  fiches: { total: number; published: number; draft: number };
  flashcards: { total: number; published: number; draft: number };
  resources: { total: number; published: number; draft: number };
}

const emptyStats: ContentStats = {
  qcm: { total: 0, published: 0, draft: 0 },
  fiches: { total: 0, published: 0, draft: 0 },
  flashcards: { total: 0, published: 0, draft: 0 },
  resources: { total: 0, published: 0, draft: 0 },
};

export default function AdminStudio() {
  const [stats, setStats] = useState<ContentStats>(emptyStats);
  const [activeTab, setActiveTab] = useState("qcm");

  useEffect(() => {
    const fetchStats = async () => {
      const [{ data: qcm }, { data: fiches }, { data: fc }, { data: res }] = await Promise.all([
        supabase.from("qcm_questions").select("status"),
        supabase.from("revision_sheets").select("status"),
        supabase.from("flashcards").select("status"),
        supabase.from("course_resources").select("status"),
      ]);
      const count = (arr: any[] | null) => ({
        total: arr?.length ?? 0,
        published: arr?.filter(r => r.status === "published").length ?? 0,
        draft: arr?.filter(r => r.status === "draft").length ?? 0,
      });
      setStats({ qcm: count(qcm), fiches: count(fiches), flashcards: count(fc), resources: count(res) });
    };
    fetchStats();
  }, [activeTab]);

  const totalContent = stats.qcm.total + stats.fiches.total + stats.flashcards.total + stats.resources.total;
  const totalPublished = stats.qcm.published + stats.fiches.published + stats.flashcards.published + stats.resources.published;
  const totalDraft = stats.qcm.draft + stats.fiches.draft + stats.flashcards.draft + stats.resources.draft;

  const tabItems = [
    { value: "qcm", label: "QCM", icon: Brain, count: stats.qcm.total, published: stats.qcm.published },
    { value: "fiches", label: "Fiches", icon: FileText, count: stats.fiches.total, published: stats.fiches.published },
    { value: "flashcards", label: "Flashcards", icon: Layers, count: stats.flashcards.total, published: stats.flashcards.published },
    { value: "resources", label: "Ressources", icon: FolderOpen, count: stats.resources.total, published: stats.resources.published },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold">Studio pédagogique</h1>
          <p className="text-muted-foreground">Créer, éditer et publier vos contenus de formation</p>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="border-border/60">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2.5">
                <FolderOpen className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold leading-none">{totalContent}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Contenus total</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/60">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-success/10 p-2.5">
                <CheckCircle2 className="w-5 h-5 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold leading-none">{totalPublished}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Publiés</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/60">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-warning/10 p-2.5">
                <Clock className="w-5 h-5 text-warning" />
              </div>
              <div>
                <p className="text-2xl font-bold leading-none">{totalDraft}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Brouillons</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/60">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-info/10 p-2.5">
                <Brain className="w-5 h-5 text-info" />
              </div>
              <div>
                <p className="text-2xl font-bold leading-none">{stats.qcm.total}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Questions QCM</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs with badges */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="w-full justify-start h-auto flex-wrap gap-1 bg-muted/50 p-1">
            {tabItems.map(tab => (
              <TabsTrigger key={tab.value} value={tab.value} className="gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm px-4 py-2">
                <tab.icon className="w-4 h-4" />
                <span>{tab.label}</span>
                <Badge variant="secondary" className="ml-1 h-5 min-w-[20px] px-1.5 text-[10px] font-semibold">
                  {tab.count}
                </Badge>
                {tab.published > 0 && (
                  <Badge variant="success" className="h-5 min-w-[20px] px-1.5 text-[10px] font-semibold">
                    {tab.published}
                  </Badge>
                )}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="qcm" className="mt-4"><StudioQCM /></TabsContent>
          <TabsContent value="fiches" className="mt-4"><StudioRevisionSheets /></TabsContent>
          <TabsContent value="flashcards" className="mt-4"><StudioFlashcards /></TabsContent>
          <TabsContent value="resources" className="mt-4"><StudioResources /></TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
