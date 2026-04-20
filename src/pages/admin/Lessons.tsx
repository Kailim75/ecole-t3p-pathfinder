import { useEffect, useState, useMemo } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  BookOpen, Plus, Pencil, Trash2, GripVertical, Eye, EyeOff, 
  ChevronRight, Layers, FileText, Clock, CheckCircle2, 
  ArrowUp, ArrowDown, Code, MonitorPlay
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

interface Module {
  id: string;
  code: string;
  title: string;
  lesson_count?: number;
  published_count?: number;
}

interface LessonRow {
  id: string;
  title: string;
  order_index: number;
  content_markdown: string;
  estimated_minutes: number | null;
  is_published: boolean;
}

export default function AdminLessons() {
  const { user, orgId } = useAuth();
  const [modules, setModules] = useState<Module[]>([]);
  const [selectedModuleId, setSelectedModuleId] = useState<string>("");
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [lessonsLoading, setLessonsLoading] = useState(false);

  // Form state
  const [editingLesson, setEditingLesson] = useState<LessonRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formOrder, setFormOrder] = useState(0);
  const [formContent, setFormContent] = useState("");
  const [formMinutes, setFormMinutes] = useState<number | "">("");
  const [formPublished, setFormPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editorTab, setEditorTab] = useState<"edit" | "preview" | "split">("split");

  // Load modules with lesson counts
  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const [{ data: mods }, { data: lessonCounts }] = await Promise.all([
        supabase.from("modules").select("id, code, title").order("order_index"),
        supabase.from("module_lessons").select("module_id, is_published"),
      ]);
      
      const countMap = new Map<string, { total: number; published: number }>();
      for (const l of lessonCounts ?? []) {
        const prev = countMap.get(l.module_id) ?? { total: 0, published: 0 };
        prev.total++;
        if (l.is_published) prev.published++;
        countMap.set(l.module_id, prev);
      }
      
      setModules((mods ?? []).map(m => ({
        ...m,
        lesson_count: countMap.get(m.id)?.total ?? 0,
        published_count: countMap.get(m.id)?.published ?? 0,
      })));
      setLoading(false);
    };
    load();
  }, [user]);

  // Load lessons for selected module
  useEffect(() => {
    if (!selectedModuleId) { setLessons([]); return; }
    const load = async () => {
      setLessonsLoading(true);
      const { data } = await supabase
        .from("module_lessons")
        .select("id, title, order_index, content_markdown, estimated_minutes, is_published")
        .eq("module_id", selectedModuleId)
        .order("order_index");
      setLessons(data ?? []);
      setLessonsLoading(false);
    };
    load();
  }, [selectedModuleId]);

  const selectedModule = modules.find(m => m.id === selectedModuleId);
  const publishedLessons = lessons.filter(l => l.is_published).length;
  const draftLessons = lessons.filter(l => !l.is_published).length;
  const totalMinutes = lessons.reduce((acc, l) => acc + (l.estimated_minutes ?? 0), 0);

  const openCreate = () => {
    setEditingLesson(null);
    const maxOrder = lessons.length > 0 ? Math.max(...lessons.map(l => l.order_index)) : 0;
    setFormTitle("");
    setFormOrder(maxOrder + 10);
    setFormContent("# Nouvelle leçon\n\n## Objectifs\n\n- \n\n## Contenu\n\n\n\n## À retenir\n\n");
    setFormMinutes("");
    setFormPublished(true);
    setEditorTab("split");
    setDialogOpen(true);
  };

  const openEdit = (lesson: LessonRow) => {
    setEditingLesson(lesson);
    setFormTitle(lesson.title);
    setFormOrder(lesson.order_index);
    setFormContent(lesson.content_markdown);
    setFormMinutes(lesson.estimated_minutes ?? "");
    setFormPublished(lesson.is_published);
    setEditorTab("split");
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formTitle.trim() || !selectedModuleId || !orgId) return;
    setSaving(true);

    const payload = {
      org_id: orgId,
      module_id: selectedModuleId,
      title: formTitle.trim(),
      order_index: formOrder,
      content_markdown: formContent,
      estimated_minutes: formMinutes === "" ? null : Number(formMinutes),
      is_published: formPublished,
    };

    if (editingLesson) {
      const { error } = await supabase.from("module_lessons").update(payload).eq("id", editingLesson.id);
      if (error) toast.error(error.message);
      else toast.success("Leçon mise à jour");
    } else {
      const { error } = await supabase.from("module_lessons").insert(payload);
      if (error) toast.error(error.message);
      else toast.success("Leçon créée");
    }

    setSaving(false);
    setDialogOpen(false);
    const { data } = await supabase
      .from("module_lessons")
      .select("id, title, order_index, content_markdown, estimated_minutes, is_published")
      .eq("module_id", selectedModuleId)
      .order("order_index");
    setLessons(data ?? []);
  };

  const handleDelete = async (lessonId: string) => {
    if (!confirm("Supprimer cette leçon ?")) return;
    const { error } = await supabase.from("module_lessons").delete().eq("id", lessonId);
    if (error) toast.error(error.message);
    else {
      setLessons(prev => prev.filter(l => l.id !== lessonId));
      toast.success("Leçon supprimée");
    }
  };

  const togglePublish = async (lesson: LessonRow) => {
    const { error } = await supabase.from("module_lessons").update({ is_published: !lesson.is_published }).eq("id", lesson.id);
    if (error) { toast.error(error.message); return; }
    setLessons(prev => prev.map(l => l.id === lesson.id ? { ...l, is_published: !l.is_published } : l));
    toast.success(lesson.is_published ? "Leçon dépubliée" : "Leçon publiée");
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-4 pb-20 md:pb-0">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-12 w-full max-w-sm" />
          <Skeleton className="h-40" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        {/* Premium Header */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Layers className="w-4 h-4" />
          <span>Pédagogie</span>
          <ChevronRight className="w-4 h-4" />
          <span className="text-foreground font-medium">Éditeur de cours</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Éditeur de cours</h1>
            <p className="text-muted-foreground">Créez et éditez le contenu des leçons avec prévisualisation en temps réel</p>
          </div>
        </div>

        {/* Module Selector — Card style */}
        <Card className="bg-gradient-to-br from-card to-primary/5 border-none shadow-md">
          <CardContent className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="flex-1">
                <Label className="mb-1.5 block text-sm font-medium">Module</Label>
                <Select value={selectedModuleId} onValueChange={setSelectedModuleId}>
                  <SelectTrigger className="bg-background/80">
                    <SelectValue placeholder="Choisissez un module pour éditer ses leçons" />
                  </SelectTrigger>
                  <SelectContent>
                    {modules.map(m => (
                      <SelectItem key={m.id} value={m.id}>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs text-muted-foreground">{m.code}</span>
                          <span>{m.title}</span>
                          <Badge variant="secondary" className="text-[10px] ml-auto">
                            {m.lesson_count} leçon{(m.lesson_count ?? 0) > 1 ? "s" : ""}
                          </Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedModuleId && (
                <Button onClick={openCreate} className="shrink-0">
                  <Plus className="w-4 h-4 mr-1" /> Nouvelle leçon
                </Button>
              )}
            </div>

            {/* Module KPIs */}
            {selectedModule && lessons.length > 0 && (
              <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-border/50">
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span className="font-medium">{publishedLessons}</span>
                  <span className="text-muted-foreground">publiée{publishedLessons > 1 ? "s" : ""}</span>
                </div>
                {draftLessons > 0 && (
                  <div className="flex items-center gap-2 text-sm">
                    <FileText className="w-4 h-4 text-amber-500" />
                    <span className="font-medium">{draftLessons}</span>
                    <span className="text-muted-foreground">brouillon{draftLessons > 1 ? "s" : ""}</span>
                  </div>
                )}
                {totalMinutes > 0 && (
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="w-4 h-4 text-primary" />
                    <span className="font-medium">{totalMinutes} min</span>
                    <span className="text-muted-foreground">de contenu</span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Lessons list */}
        {lessonsLoading ? (
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20" />)}
          </div>
        ) : selectedModuleId && lessons.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center mb-6">
                <BookOpen className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-semibold mb-2">Aucune leçon</h2>
              <p className="text-muted-foreground max-w-md mb-6">
                Ce module n'a pas encore de contenu. Créez votre première leçon pour commencer à construire le cours.
              </p>
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4 mr-1" /> Créer la première leçon
              </Button>
            </CardContent>
          </Card>
        ) : !selectedModuleId ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-muted/50 to-muted/20 flex items-center justify-center mb-6">
                <Layers className="w-8 h-8 text-muted-foreground" />
              </div>
              <h2 className="text-lg font-semibold mb-2">Sélectionnez un module</h2>
              <p className="text-muted-foreground max-w-md">
                Choisissez un module ci-dessus pour voir et éditer ses leçons.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {lessons.map((lesson, idx) => (
              <Card 
                key={lesson.id} 
                className={cn(
                  "transition-all hover:shadow-md cursor-pointer border-l-4",
                  lesson.is_published 
                    ? "border-l-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/10" 
                    : "border-l-amber-400 bg-amber-50/30 dark:bg-amber-950/10"
                )}
                onClick={() => openEdit(lesson)}
              >
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={cn(
                    "w-10 h-10 rounded-lg flex items-center justify-center font-bold text-sm shrink-0",
                    lesson.is_published 
                      ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300"
                  )}>
                    {idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{lesson.title}</span>
                      <Badge variant={lesson.is_published ? "success" : "warning"} className="text-[10px]">
                        {lesson.is_published ? "Publié" : "Brouillon"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      {lesson.estimated_minutes && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {lesson.estimated_minutes} min
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <FileText className="w-3 h-3" /> {lesson.content_markdown.length} car.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); togglePublish(lesson); }} title={lesson.is_published ? "Dépublier" : "Publier"}>
                      {lesson.is_published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); openEdit(lesson); }}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); handleDelete(lesson.id); }}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Create/Edit Dialog with Preview */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-6xl max-h-[95vh] overflow-hidden flex flex-col">
            <DialogHeader className="shrink-0">
              <div className="flex items-center justify-between">
                <DialogTitle>{editingLesson ? "Modifier la leçon" : "Nouvelle leçon"}</DialogTitle>
                <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5">
                  <Button 
                    variant={editorTab === "edit" ? "secondary" : "ghost"} 
                    size="sm" 
                    className="h-7 text-xs gap-1"
                    onClick={() => setEditorTab("edit")}
                  >
                    <Code className="w-3 h-3" /> Édition
                  </Button>
                  <Button 
                    variant={editorTab === "split" ? "secondary" : "ghost"} 
                    size="sm" 
                    className="h-7 text-xs gap-1"
                    onClick={() => setEditorTab("split")}
                  >
                    <Layers className="w-3 h-3" /> Split
                  </Button>
                  <Button 
                    variant={editorTab === "preview" ? "secondary" : "ghost"} 
                    size="sm" 
                    className="h-7 text-xs gap-1"
                    onClick={() => setEditorTab("preview")}
                  >
                    <MonitorPlay className="w-3 h-3" /> Aperçu apprenant
                  </Button>
                </div>
              </div>
            </DialogHeader>
            
            <div className="flex-1 overflow-hidden flex flex-col gap-4">
              {/* Metadata row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
                <div>
                  <Label className="text-xs">Titre</Label>
                  <Input value={formTitle} onChange={e => setFormTitle(e.target.value)} placeholder="Ex: Introduction & objectifs" className="h-9" />
                </div>
                <div>
                  <Label className="text-xs">Ordre</Label>
                  <Input type="number" value={formOrder} onChange={e => setFormOrder(Number(e.target.value))} className="h-9" />
                </div>
                <div>
                  <Label className="text-xs">Durée (min)</Label>
                  <Input type="number" value={formMinutes} onChange={e => setFormMinutes(e.target.value === "" ? "" : Number(e.target.value))} placeholder="Optionnel" className="h-9" />
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex items-center gap-2">
                    <Switch checked={formPublished} onCheckedChange={setFormPublished} />
                    <Label className="text-xs">{formPublished ? "Publié" : "Brouillon"}</Label>
                  </div>
                </div>
              </div>

              {/* Editor + Preview */}
              <div className={cn(
                "flex-1 overflow-hidden rounded-lg border",
                editorTab === "split" ? "grid grid-cols-2 divide-x" : ""
              )}>
                {/* Editor pane */}
                {(editorTab === "edit" || editorTab === "split") && (
                  <div className="flex flex-col h-full overflow-hidden">
                    <div className="px-3 py-2 bg-muted/50 border-b flex items-center gap-2">
                      <Code className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-xs font-medium text-muted-foreground">Markdown</span>
                    </div>
                    <Textarea
                      value={formContent}
                      onChange={e => setFormContent(e.target.value)}
                      placeholder="# Titre de la leçon&#10;&#10;Votre contenu en Markdown..."
                      className="flex-1 rounded-none border-0 resize-none font-mono text-sm focus-visible:ring-0 min-h-[300px]"
                    />
                  </div>
                )}

                {/* Preview pane */}
                {(editorTab === "preview" || editorTab === "split") && (
                  <div className="flex flex-col h-full overflow-hidden">
                    <div className="px-3 py-2 bg-muted/50 border-b flex items-center gap-2">
                      <MonitorPlay className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-xs font-medium text-muted-foreground">Rendu apprenant</span>
                    </div>
                    <div className="flex-1 overflow-y-auto p-6">
                      {/* Simulated learner header */}
                      <div className="mb-6 pb-4 border-b">
                        <h2 className="text-lg font-bold">{formTitle || "Sans titre"}</h2>
                        {(formMinutes !== "" && formMinutes !== 0) && (
                          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Durée estimée : {formMinutes} min
                          </p>
                        )}
                      </div>
                      <div className="prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown>{formContent || "*Commencez à écrire du contenu Markdown dans l'éditeur...*"}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex justify-between items-center shrink-0">
                <p className="text-xs text-muted-foreground">
                  {formContent.length} caractères • Markdown supporté (titres, listes, gras, italique, citations, code)
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setDialogOpen(false)}>Annuler</Button>
                  <Button onClick={handleSave} disabled={saving || !formTitle.trim()}>
                    {saving ? "Enregistrement..." : editingLesson ? "Mettre à jour" : "Créer la leçon"}
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
