import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { downloadCSV } from "@/lib/exports";
import { Plus, Download, Pencil, Eye, EyeOff } from "lucide-react";

export default function AdminPositionnement() {
  const [tests, setTests] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editTestOpen, setEditTestOpen] = useState(false);
  const [editTest, setEditTest] = useState<any>(null);
  const [editQOpen, setEditQOpen] = useState(false);
  const [editQ, setEditQ] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);

  const fetchAll = async () => {
    const [{ data: t }, { data: a }, { data: p }] = await Promise.all([
      supabase.from("positionnement_tests").select("*").order("created_at", { ascending: false }),
      supabase.from("positionnement_attempts").select("*"),
      supabase.from("profiles").select("user_id, first_name, last_name, formation_type"),
    ]);
    setTests((t as any[]) ?? []);
    setAttempts((a as any[]) ?? []);
    setProfiles(p ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const loadQuestions = async (testId: string) => {
    setSelectedTestId(testId);
    const { data } = await supabase.from("positionnement_questions").select("*").eq("test_id", testId).order("sort_order");
    setQuestions((data as any[]) ?? []);
  };

  const saveTest = async () => {
    if (!editTest?.title || !editTest.formation_type) {
      toast({ title: "Champs requis", variant: "destructive" }); return;
    }
    const payload = { title: editTest.title, formation_type: editTest.formation_type, status: editTest.status ?? "draft" };
    if (editTest.id) {
      await supabase.from("positionnement_tests").update(payload).eq("id", editTest.id);
    } else {
      await supabase.from("positionnement_tests").insert(payload);
    }
    toast({ title: "Test enregistré" });
    setEditTestOpen(false);
    fetchAll();
  };

  const saveQuestion = async () => {
    if (!editQ?.question || !selectedTestId) return;
    const payload = {
      test_id: selectedTestId,
      question: editQ.question,
      choices: editQ.choices ?? ["", "", "", ""],
      correct_answer: editQ.correct_answer ?? 0,
      explanation: editQ.explanation || null,
      sort_order: editQ.sort_order ?? 0,
    };
    if (editQ.id) {
      await supabase.from("positionnement_questions").update(payload).eq("id", editQ.id);
    } else {
      await supabase.from("positionnement_questions").insert(payload);
    }
    toast({ title: "Question enregistrée" });
    setEditQOpen(false);
    loadQuestions(selectedTestId);
  };

  const exportResults = () => {
    const data = attempts.map(a => {
      const p = profiles.find(pr => pr.user_id === a.user_id);
      const t = tests.find(te => te.id === a.test_id);
      return {
        apprenant: p ? `${p.first_name} ${p.last_name}` : a.user_id,
        test: t?.title ?? a.test_id,
        score: a.score,
        date: a.finished_at ?? a.started_at,
      };
    });
    downloadCSV(data, "positionnement_resultats");
  };

  if (loading) return <AppLayout><div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div></AppLayout>;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Positionnement</h1>
            <p className="text-muted-foreground">Tests de positionnement Qualiopi</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={exportResults}><Download className="w-4 h-4 mr-1" />Export résultats</Button>
            <Button size="sm" onClick={() => { setEditTest({ title: "", formation_type: "vtc", status: "draft" }); setEditTestOpen(true); }}><Plus className="w-4 h-4 mr-1" />Nouveau test</Button>
          </div>
        </div>

        <Tabs defaultValue="tests">
          <TabsList>
            <TabsTrigger value="tests">Tests</TabsTrigger>
            <TabsTrigger value="results">Résultats</TabsTrigger>
          </TabsList>

          <TabsContent value="tests" className="space-y-4">
            {tests.map(t => (
              <Card key={t.id} className="cursor-pointer" onClick={() => loadQuestions(t.id)}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{t.title}</p>
                      <p className="text-xs text-muted-foreground">{t.formation_type.toUpperCase()}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{t.status === "published" ? "Publié" : "Brouillon"}</Badge>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); setEditTest(t); setEditTestOpen(true); }}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

            {selectedTestId && (
              <Card>
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <CardTitle className="text-base">Questions du test</CardTitle>
                  <Button size="sm" onClick={() => { setEditQ({ question: "", choices: ["", "", "", ""], correct_answer: 0 }); setEditQOpen(true); }}>
                    <Plus className="w-4 h-4 mr-1" />Ajouter
                  </Button>
                </CardHeader>
                <CardContent>
                  {questions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Aucune question</p>
                  ) : (
                    <div className="space-y-2">
                      {questions.map((q, i) => (
                        <div key={q.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                          <span className="text-sm">{i + 1}. {q.question.slice(0, 80)}{q.question.length > 80 ? "..." : ""}</span>
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditQ({ ...q, choices: Array.isArray(q.choices) ? q.choices : [] }); setEditQOpen(true); }}>
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="results">
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Apprenant</TableHead>
                    <TableHead>Test</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attempts.length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">Aucun résultat</TableCell></TableRow>
                  ) : attempts.map(a => {
                    const p = profiles.find(pr => pr.user_id === a.user_id);
                    const t = tests.find(te => te.id === a.test_id);
                    return (
                      <TableRow key={a.id}>
                        <TableCell>{p ? `${p.first_name} ${p.last_name}` : "—"}</TableCell>
                        <TableCell>{t?.title ?? "—"}</TableCell>
                        <TableCell><Badge variant="outline">{a.score}%</Badge></TableCell>
                        <TableCell className="text-sm text-muted-foreground">{a.finished_at ? new Date(a.finished_at).toLocaleDateString("fr-FR") : "En cours"}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit Test Dialog */}
      <Dialog open={editTestOpen} onOpenChange={setEditTestOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editTest?.id ? "Modifier le test" : "Nouveau test"}</DialogTitle></DialogHeader>
          {editTest && (
            <div className="space-y-4">
              <div><Label>Titre *</Label><Input value={editTest.title ?? ""} onChange={e => setEditTest({ ...editTest, title: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Formation</Label>
                  <Select value={editTest.formation_type ?? "vtc"} onValueChange={v => setEditTest({ ...editTest, formation_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="taxi">Taxi</SelectItem>
                      <SelectItem value="vtc">VTC</SelectItem>
                      <SelectItem value="vmdtr">VMDTR</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Statut</Label>
                  <Select value={editTest.status ?? "draft"} onValueChange={v => setEditTest({ ...editTest, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Brouillon</SelectItem>
                      <SelectItem value="published">Publié</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditTestOpen(false)}>Annuler</Button>
                <Button onClick={saveTest}>Enregistrer</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Question Dialog */}
      <Dialog open={editQOpen} onOpenChange={setEditQOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{editQ?.id ? "Modifier" : "Nouvelle question"}</DialogTitle></DialogHeader>
          {editQ && (
            <div className="space-y-4">
              <div><Label>Question *</Label><Textarea value={editQ.question ?? ""} onChange={e => setEditQ({ ...editQ, question: e.target.value })} rows={2} /></div>
              <div className="grid grid-cols-2 gap-3">
                {(editQ.choices ?? []).map((c: string, i: number) => (
                  <div key={i}>
                    <Label>Choix {String.fromCharCode(65 + i)}</Label>
                    <Input value={c} onChange={e => {
                      const ch = [...(editQ.choices ?? [])];
                      ch[i] = e.target.value;
                      setEditQ({ ...editQ, choices: ch });
                    }} />
                  </div>
                ))}
              </div>
              <div>
                <Label>Bonne réponse</Label>
                <Select value={String(editQ.correct_answer ?? 0)} onValueChange={v => setEditQ({ ...editQ, correct_answer: parseInt(v) })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">A</SelectItem>
                    <SelectItem value="1">B</SelectItem>
                    <SelectItem value="2">C</SelectItem>
                    <SelectItem value="3">D</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Explication</Label><Textarea value={editQ.explanation ?? ""} onChange={e => setEditQ({ ...editQ, explanation: e.target.value })} rows={2} /></div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditQOpen(false)}>Annuler</Button>
                <Button onClick={saveQuestion}>Enregistrer</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
