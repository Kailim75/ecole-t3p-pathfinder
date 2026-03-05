import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { BookOpen, Plus, Pencil, Trash2, GripVertical } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface Module {
  id: string;
  code: string;
  title: string;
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

  // Load modules
  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data } = await supabase
        .from("modules")
        .select("id, code, title")
        .order("order_index");
      setModules(data ?? []);
      setLoading(false);
    };
    load();
  }, [user]);

  // Load lessons for selected module
  useEffect(() => {
    if (!selectedModuleId) {
      setLessons([]);
      return;
    }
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

  const openCreate = () => {
    setEditingLesson(null);
    const maxOrder = lessons.length > 0 ? Math.max(...lessons.map((l) => l.order_index)) : 0;
    setFormTitle("");
    setFormOrder(maxOrder + 10);
    setFormContent("");
    setFormMinutes("");
    setFormPublished(true);
    setDialogOpen(true);
  };

  const openEdit = (lesson: LessonRow) => {
    setEditingLesson(lesson);
    setFormTitle(lesson.title);
    setFormOrder(lesson.order_index);
    setFormContent(lesson.content_markdown);
    setFormMinutes(lesson.estimated_minutes ?? "");
    setFormPublished(lesson.is_published);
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
      const { error } = await supabase
        .from("module_lessons")
        .update(payload)
        .eq("id", editingLesson.id);
      if (error) toast.error(error.message);
      else toast.success("Leçon mise à jour");
    } else {
      const { error } = await supabase.from("module_lessons").insert(payload);
      if (error) toast.error(error.message);
      else toast.success("Leçon créée");
    }

    setSaving(false);
    setDialogOpen(false);

    // Refresh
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
      setLessons((prev) => prev.filter((l) => l.id !== lessonId));
      toast.success("Leçon supprimée");
    }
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
        <div>
          <h1 className="text-2xl font-bold">Gestion des leçons</h1>
          <p className="text-muted-foreground">Créez et éditez le contenu de cours par module</p>
        </div>

        {/* Module selector */}
        <div className="flex items-end gap-4 flex-wrap">
          <div className="w-full max-w-md">
            <Label className="mb-1.5 block text-sm">Module</Label>
            <Select value={selectedModuleId} onValueChange={setSelectedModuleId}>
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner un module" />
              </SelectTrigger>
              <SelectContent>
                {modules.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.code} — {m.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedModuleId && (
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4 mr-1" /> Nouvelle leçon
            </Button>
          )}
        </div>

        {/* Lessons list */}
        {lessonsLoading ? (
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16" />)}
          </div>
        ) : selectedModuleId && lessons.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <BookOpen className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">Aucune leçon pour ce module</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {lessons.map((lesson) => (
              <Card key={lesson.id}>
                <CardContent className="p-4 flex items-center gap-3">
                  <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm truncate">{lesson.title}</span>
                      <span className="text-xs text-muted-foreground">#{lesson.order_index}</span>
                      {!lesson.is_published && (
                        <span className="text-xs bg-muted px-1.5 py-0.5 rounded">Brouillon</span>
                      )}
                    </div>
                    {lesson.estimated_minutes && (
                      <span className="text-xs text-muted-foreground">{lesson.estimated_minutes} min</span>
                    )}
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => openEdit(lesson)}>
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(lesson.id)}>
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Create/Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingLesson ? "Modifier la leçon" : "Nouvelle leçon"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Titre</Label>
                <Input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder="Ex: Introduction & objectifs" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Ordre d'affichage</Label>
                  <Input type="number" value={formOrder} onChange={(e) => setFormOrder(Number(e.target.value))} />
                </div>
                <div>
                  <Label>Durée estimée (min)</Label>
                  <Input type="number" value={formMinutes} onChange={(e) => setFormMinutes(e.target.value === "" ? "" : Number(e.target.value))} placeholder="Optionnel" />
                </div>
              </div>
              <div>
                <Label>Contenu (Markdown)</Label>
                <Textarea
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="# Titre de la leçon&#10;&#10;Votre contenu en Markdown..."
                  rows={14}
                  className="font-mono text-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={formPublished} onCheckedChange={setFormPublished} />
                <Label>Publié</Label>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>Annuler</Button>
                <Button onClick={handleSave} disabled={saving || !formTitle.trim()}>
                  {saving ? "Enregistrement..." : "Enregistrer"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
