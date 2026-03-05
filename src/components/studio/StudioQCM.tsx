import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { downloadCSV } from "@/lib/exports";
import { Plus, Search, Download, Upload, Copy, Archive, Eye, EyeOff, Pencil } from "lucide-react";

interface QCMQuestion {
  id: string;
  question: string;
  options: any;
  correct_answer: number;
  explanation: string | null;
  exam_id: string;
  submodule_id: string | null;
  sort_order: number;
  status: string;
  difficulty: string;
  tags: string[];
  reference_text: string | null;
  traps: string | null;
}

const statusColors: Record<string, string> = {
  published: "bg-success/10 text-success border-success/20",
  draft: "bg-warning/10 text-warning border-warning/20",
  archived: "bg-muted text-muted-foreground",
};

const difficultyLabels: Record<string, string> = {
  easy: "Facile",
  medium: "Moyen",
  hard: "Difficile",
};

export default function StudioQCM() {
  const { user } = useAuth();
  const [questions, setQuestions] = useState<QCMQuestion[]>([]);
  const [exams, setExams] = useState<{ id: string; title: string; formation_type: string }[]>([]);
  const [submodules, setSubmodules] = useState<{ id: string; name: string; module: string; formation_type: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterFormation, setFilterFormation] = useState("all");
  const [filterDifficulty, setFilterDifficulty] = useState("all");
  const [editOpen, setEditOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editItem, setEditItem] = useState<Partial<QCMQuestion> | null>(null);
  const [importData, setImportData] = useState<any[]>([]);
  const [importFile, setImportFile] = useState<File | null>(null);

  const fetchAll = async () => {
    const [{ data: q }, { data: e }, { data: s }] = await Promise.all([
      supabase.from("qcm_questions").select("id, question, options, correct_answer, explanation, exam_id, submodule_id, sort_order, status, difficulty, tags, reference_text, traps").order("sort_order"),
      supabase.from("qcm_exams").select("id, title, formation_type"),
      supabase.from("submodules").select("id, name, module, formation_type"),
    ]);
    setQuestions((q as any[]) ?? []);
    setExams(e ?? []);
    setSubmodules(s ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const examMap = useMemo(() => new Map(exams.map(e => [e.id, e])), [exams]);

  const filtered = useMemo(() => {
    return questions.filter(q => {
      if (search && !q.question.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterStatus !== "all" && q.status !== filterStatus) return false;
      if (filterDifficulty !== "all" && q.difficulty !== filterDifficulty) return false;
      if (filterFormation !== "all") {
        const exam = examMap.get(q.exam_id);
        if (!exam || exam.formation_type !== filterFormation) return false;
      }
      return true;
    });
  }, [questions, search, filterStatus, filterFormation, filterDifficulty, examMap]);

  const openCreate = () => {
    setEditItem({ question: "", options: ["", "", "", ""], correct_answer: 0, explanation: "", exam_id: exams[0]?.id ?? "", status: "draft", difficulty: "medium", tags: [], traps: "", reference_text: "" });
    setEditOpen(true);
  };

  const openEdit = (q: QCMQuestion) => {
    setEditItem({ ...q, options: Array.isArray(q.options) ? q.options : ["", "", "", ""] });
    setEditOpen(true);
  };

  const saveQuestion = async () => {
    if (!editItem?.question || !editItem.exam_id) {
      toast({ title: "Erreur", description: "Question et examen requis", variant: "destructive" });
      return;
    }
    const payload = {
      question: editItem.question,
      options: editItem.options,
      correct_answer: editItem.correct_answer ?? 0,
      explanation: editItem.explanation || null,
      exam_id: editItem.exam_id,
      submodule_id: editItem.submodule_id || null,
      status: editItem.status ?? "draft",
      difficulty: editItem.difficulty ?? "medium",
      tags: editItem.tags ?? [],
      traps: editItem.traps || null,
      reference_text: editItem.reference_text || null,
      updated_by: user?.id,
    };

    if (editItem.id) {
      const { error } = await supabase.from("qcm_questions").update(payload).eq("id", editItem.id);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Question mise à jour" });
    } else {
      const { error } = await supabase.from("qcm_questions").insert(payload);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Question créée" });
    }
    setEditOpen(false);
    fetchAll();
  };

  const duplicate = async (q: QCMQuestion) => {
    const { id, ...rest } = q;
    await supabase.from("qcm_questions").insert({ ...rest, status: "draft", updated_by: user?.id } as any);
    toast({ title: "Question dupliquée" });
    fetchAll();
  };

  const togglePublish = async (q: QCMQuestion) => {
    const newStatus = q.status === "published" ? "draft" : "published";
    await supabase.from("qcm_questions").update({ status: newStatus, updated_by: user?.id }).eq("id", q.id);
    toast({ title: newStatus === "published" ? "Publié" : "Dépublié" });
    fetchAll();
  };

  const archive = async (q: QCMQuestion) => {
    await supabase.from("qcm_questions").update({ status: "archived", updated_by: user?.id }).eq("id", q.id);
    toast({ title: "Archivé" });
    fetchAll();
  };

  const exportCSV = () => {
    const data = filtered.map(q => ({
      question: q.question,
      option_a: (q.options as any)?.[0] ?? "",
      option_b: (q.options as any)?.[1] ?? "",
      option_c: (q.options as any)?.[2] ?? "",
      option_d: (q.options as any)?.[3] ?? "",
      correct_answer: q.correct_answer,
      explanation: q.explanation ?? "",
      difficulty: q.difficulty,
      status: q.status,
      exam: examMap.get(q.exam_id)?.title ?? "",
    }));
    downloadCSV(data, "qcm_questions_export");
  };

  const handleImportFile = (file: File) => {
    setImportFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const lines = text.split("\n").filter(l => l.trim());
      if (lines.length < 2) { toast({ title: "Fichier vide", variant: "destructive" }); return; }
      const headers = lines[0].split(",").map(h => h.trim().replace(/^"/, "").replace(/"$/, ""));
      const rows = lines.slice(1).map(line => {
        const vals = line.split(",").map(v => v.trim().replace(/^"/, "").replace(/"$/, ""));
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => { obj[h] = vals[i] ?? ""; });
        return obj;
      });
      setImportData(rows);
    };
    reader.readAsText(file);
  };

  const executeImport = async () => {
    if (!importData.length || !exams.length) return;
    const rows = importData.map(r => ({
      question: r.question ?? "",
      options: [r.option_a ?? "", r.option_b ?? "", r.option_c ?? "", r.option_d ?? ""],
      correct_answer: parseInt(r.correct_answer ?? "0"),
      explanation: r.explanation ?? null,
      exam_id: exams.find(e => e.title === r.exam)?.id ?? exams[0].id,
      difficulty: r.difficulty || "medium",
      status: "draft" as const,
      updated_by: user?.id,
    }));
    const valid = rows.filter(r => r.question.length > 0);
    if (!valid.length) { toast({ title: "Aucune question valide", variant: "destructive" }); return; }
    const { error } = await supabase.from("qcm_questions").insert(valid as any);
    if (error) { toast({ title: "Erreur import", description: error.message, variant: "destructive" }); return; }
    toast({ title: `${valid.length} questions importées` });
    setImportOpen(false);
    setImportData([]);
    fetchAll();
  };

  if (loading) return <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[130px]"><SelectValue placeholder="Statut" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous</SelectItem>
            <SelectItem value="published">Publié</SelectItem>
            <SelectItem value="draft">Brouillon</SelectItem>
            <SelectItem value="archived">Archivé</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterFormation} onValueChange={setFilterFormation}>
          <SelectTrigger className="w-[120px]"><SelectValue placeholder="Formation" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes</SelectItem>
            <SelectItem value="taxi">Taxi</SelectItem>
            <SelectItem value="vtc">VTC</SelectItem>
            <SelectItem value="vmdtr">VMDTR</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterDifficulty} onValueChange={setFilterDifficulty}>
          <SelectTrigger className="w-[120px]"><SelectValue placeholder="Difficulté" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes</SelectItem>
            <SelectItem value="easy">Facile</SelectItem>
            <SelectItem value="medium">Moyen</SelectItem>
            <SelectItem value="hard">Difficile</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-1" />Créer</Button>
        <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}><Upload className="w-4 h-4 mr-1" />Import</Button>
        <Button size="sm" variant="outline" onClick={exportCSV}><Download className="w-4 h-4 mr-1" />Export</Button>
      </div>

      <p className="text-sm text-muted-foreground">{filtered.length} question(s)</p>

      {/* Table */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50%]">Question</TableHead>
              <TableHead>Formation</TableHead>
              <TableHead>Difficulté</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Aucune question</TableCell></TableRow>
            ) : filtered.slice(0, 50).map(q => (
              <TableRow key={q.id}>
                <TableCell className="font-medium text-sm max-w-[400px] truncate">{q.question}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="text-xs">{examMap.get(q.exam_id)?.formation_type?.toUpperCase() ?? "?"}</Badge>
                </TableCell>
                <TableCell className="text-sm">{difficultyLabels[q.difficulty] ?? q.difficulty}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={statusColors[q.status] ?? ""}>{q.status === "published" ? "Publié" : q.status === "draft" ? "Brouillon" : "Archivé"}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(q)}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => duplicate(q)}><Copy className="w-3.5 h-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => togglePublish(q)}>
                      {q.status === "published" ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => archive(q)}><Archive className="w-3.5 h-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editItem?.id ? "Modifier la question" : "Nouvelle question"}</DialogTitle>
          </DialogHeader>
          {editItem && (
            <div className="space-y-4">
              <div>
                <Label>Question *</Label>
                <Textarea value={editItem.question ?? ""} onChange={e => setEditItem({ ...editItem, question: e.target.value })} rows={3} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(editItem.options as string[] ?? []).map((opt: string, i: number) => (
                  <div key={i}>
                    <Label>Option {String.fromCharCode(65 + i)} {i === (editItem.correct_answer ?? 0) && "✓"}</Label>
                    <Input value={opt} onChange={e => {
                      const opts = [...(editItem.options as string[])];
                      opts[i] = e.target.value;
                      setEditItem({ ...editItem, options: opts });
                    }} />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label>Bonne réponse</Label>
                  <Select value={String(editItem.correct_answer ?? 0)} onValueChange={v => setEditItem({ ...editItem, correct_answer: parseInt(v) })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">A</SelectItem>
                      <SelectItem value="1">B</SelectItem>
                      <SelectItem value="2">C</SelectItem>
                      <SelectItem value="3">D</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Difficulté</Label>
                  <Select value={editItem.difficulty ?? "medium"} onValueChange={v => setEditItem({ ...editItem, difficulty: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="easy">Facile</SelectItem>
                      <SelectItem value="medium">Moyen</SelectItem>
                      <SelectItem value="hard">Difficile</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Statut</Label>
                  <Select value={editItem.status ?? "draft"} onValueChange={v => setEditItem({ ...editItem, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Brouillon</SelectItem>
                      <SelectItem value="published">Publié</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Examen *</Label>
                <Select value={editItem.exam_id ?? ""} onValueChange={v => setEditItem({ ...editItem, exam_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {exams.map(e => <SelectItem key={e.id} value={e.id}>{e.title} ({e.formation_type.toUpperCase()})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Explication</Label>
                <Textarea value={editItem.explanation ?? ""} onChange={e => setEditItem({ ...editItem, explanation: e.target.value })} rows={2} />
              </div>
              <div>
                <Label>Pièges</Label>
                <Textarea value={editItem.traps ?? ""} onChange={e => setEditItem({ ...editItem, traps: e.target.value })} rows={2} />
              </div>
              <div>
                <Label>Référence</Label>
                <Input value={editItem.reference_text ?? ""} onChange={e => setEditItem({ ...editItem, reference_text: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditOpen(false)}>Annuler</Button>
                <Button onClick={saveQuestion}>Enregistrer</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Import CSV Questions</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Colonnes attendues : question, option_a, option_b, option_c, option_d, correct_answer (0-3), explanation, difficulty, exam</p>
            <Input type="file" accept=".csv" onChange={e => e.target.files?.[0] && handleImportFile(e.target.files[0])} />
            {importData.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">{importData.length} lignes détectées</p>
                <div className="max-h-48 overflow-auto border rounded p-2 text-xs">
                  {importData.slice(0, 5).map((r, i) => (
                    <div key={i} className="py-1 border-b last:border-0">{r.question?.slice(0, 80)}...</div>
                  ))}
                  {importData.length > 5 && <div className="text-muted-foreground mt-1">... et {importData.length - 5} autres</div>}
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => { setImportOpen(false); setImportData([]); }}>Annuler</Button>
                  <Button onClick={executeImport}>Importer {importData.length} questions</Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
