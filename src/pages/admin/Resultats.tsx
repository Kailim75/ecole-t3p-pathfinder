import { useEffect, useState, useMemo } from "react";
import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  BarChart3, Brain, GraduationCap, Download, TrendingUp,
  Users, AlertTriangle, Search, Trophy,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { downloadCSV } from "@/lib/exports";
import { format } from "date-fns";

interface QuizResult {
  user_id: string; user_name: string; user_email: string;
  module_code: string; quiz_title: string; quiz_id: string;
  best_score: number; attempt_count: number; last_attempt: string;
  pass_score: number;
}

interface ExamResult {
  user_id: string; user_name: string; user_email: string;
  exam_title: string; exam_id: string;
  best_score: number; attempt_count: number; last_attempt: string;
  pass_score: number;
}

interface FailedQuestion {
  question_id: string; prompt: string; module_code: string;
  total_attempts: number; fail_count: number; fail_rate: number;
}

export default function AdminResultats() {
  const { orgId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [examResults, setExamResults] = useState<ExamResult[]>([]);
  const [failedQuestions, setFailedQuestions] = useState<FailedQuestion[]>([]);
  const [searchFilter, setSearchFilter] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [modules, setModules] = useState<{ id: string; code: string }[]>([]);

  useEffect(() => {
    if (!orgId) return;
    const load = async () => {
      // Load modules
      const { data: mods } = await supabase.from("modules").select("id, code").eq("org_id", orgId);
      setModules(mods ?? []);

      // Load quiz attempts with user info
      const { data: quizzes } = await supabase
        .from("qcm_quizzes" as any).select("id, title, module_id, pass_score, max_attempts, modules(code)")
        .eq("org_id", orgId);

      const quizIds = (quizzes ?? []).map((q: any) => q.id);
      const { data: qAttempts } = quizIds.length
        ? await supabase.from("qcm_attempts").select("id, exam_id, user_id, score, completed_at, correct_answers, total_questions")
            .in("exam_id", quizIds).not("completed_at", "is", null)
        : { data: [] };

      // Get user profiles
      const userIds = [...new Set((qAttempts ?? []).map(a => a.user_id))];
      const { data: profiles } = userIds.length
        ? await supabase.from("profiles").select("id, user_id, first_name, last_name").in("user_id", userIds)
        : { data: [] };
      const profileMap = new Map((profiles ?? []).map(p => [p.user_id, { ...p, full_name: `${p.first_name} ${p.last_name}`.trim() }]));

      // Build quiz results grouped by user+quiz
      const qrMap = new Map<string, QuizResult>();
      for (const att of qAttempts ?? []) {
        const quiz = (quizzes ?? []).find((q: any) => q.id === att.exam_id) as any;
        if (!quiz) continue;
        const key = `${att.user_id}_${att.exam_id}`;
        const existing = qrMap.get(key);
        const profile = profileMap.get(att.user_id);
        const score = att.score ?? 0;
        if (!existing) {
          qrMap.set(key, {
            user_id: att.user_id, user_name: profile?.full_name ?? "—", user_email: profile?.email ?? "",
            module_code: quiz.modules?.code ?? "", quiz_title: quiz.title, quiz_id: quiz.id,
            best_score: score, attempt_count: 1, last_attempt: att.completed_at ?? "",
            pass_score: quiz.pass_score,
          });
        } else {
          existing.best_score = Math.max(existing.best_score, score);
          existing.attempt_count++;
          if (att.completed_at && att.completed_at > existing.last_attempt) existing.last_attempt = att.completed_at;
        }
      }
      setQuizResults(Array.from(qrMap.values()));

      // Load exam attempts
      const { data: exams } = await supabase
        .from("exams" as any).select("id, title, pass_score, max_attempts, formation_id")
        .eq("org_id", orgId);

      const examIds = (exams ?? []).map((e: any) => e.id);
      const { data: eAttempts } = examIds.length
        ? await supabase.from("exam_attempts" as any).select("id, exam_id, user_id, score, finished_at")
            .in("exam_id", examIds).not("finished_at", "is", null)
        : { data: [] };

      const eUserIds = [...new Set((eAttempts ?? []).map((a: any) => a.user_id))];
      const { data: eProfiles } = eUserIds.length
        ? await supabase.from("profiles").select("id, user_id, first_name, last_name").in("user_id", eUserIds)
        : { data: [] };
      const eProfileMap = new Map((eProfiles ?? []).map(p => [p.user_id, { ...p, full_name: `${p.first_name} ${p.last_name}`.trim() }]));

      const erMap = new Map<string, ExamResult>();
      for (const att of eAttempts ?? []) {
        const exam = (exams ?? []).find((e: any) => e.id === (att as any).exam_id) as any;
        if (!exam) continue;
        const key = `${(att as any).user_id}_${(att as any).exam_id}`;
        const existing = erMap.get(key);
        const profile = eProfileMap.get((att as any).user_id);
        const score = (att as any).score ?? 0;
        if (!existing) {
          erMap.set(key, {
            user_id: (att as any).user_id, user_name: profile?.full_name ?? "—", user_email: profile?.email ?? "",
            exam_title: exam.title, exam_id: exam.id,
            best_score: score, attempt_count: 1, last_attempt: (att as any).finished_at ?? "",
            pass_score: exam.pass_score,
          });
        } else {
          existing.best_score = Math.max(existing.best_score, score);
          existing.attempt_count++;
          if ((att as any).finished_at && (att as any).finished_at > existing.last_attempt) existing.last_attempt = (att as any).finished_at;
        }
      }
      setExamResults(Array.from(erMap.values()));

      // Most failed questions - simple approach
      // Get all attempts answers or just aggregate by question correctness
      // For now, use qcm_attempts data to find questions with lowest scores
      // We'll approximate by looking at correct_answers vs total_questions ratio
      setFailedQuestions([]); // TODO: populate when we have per-question tracking

      setLoading(false);
    };
    load();
  }, [orgId]);

  // KPIs
  const quizPassRate = useMemo(() => {
    if (!quizResults.length) return 0;
    return Math.round((quizResults.filter(r => r.best_score >= r.pass_score).length / quizResults.length) * 100);
  }, [quizResults]);

  const avgQuizScore = useMemo(() => {
    if (!quizResults.length) return 0;
    return Math.round(quizResults.reduce((s, r) => s + r.best_score, 0) / quizResults.length);
  }, [quizResults]);

  const examPassRate = useMemo(() => {
    if (!examResults.length) return 0;
    return Math.round((examResults.filter(r => r.best_score >= r.pass_score).length / examResults.length) * 100);
  }, [examResults]);

  const avgExamScore = useMemo(() => {
    if (!examResults.length) return 0;
    return Math.round(examResults.reduce((s, r) => s + r.best_score, 0) / examResults.length);
  }, [examResults]);

  const filteredQuiz = useMemo(() => {
    let r = quizResults;
    if (searchFilter) {
      const s = searchFilter.toLowerCase();
      r = r.filter(x => x.user_name.toLowerCase().includes(s) || x.user_email.toLowerCase().includes(s));
    }
    if (moduleFilter !== "all") r = r.filter(x => x.module_code === moduleFilter);
    return r;
  }, [quizResults, searchFilter, moduleFilter]);

  const filteredExam = useMemo(() => {
    if (!searchFilter) return examResults;
    const s = searchFilter.toLowerCase();
    return examResults.filter(x => x.user_name.toLowerCase().includes(s) || x.user_email.toLowerCase().includes(s));
  }, [examResults, searchFilter]);

  const exportQuizCSV = () => {
    downloadCSV(filteredQuiz.map(r => ({
      Apprenant: r.user_name, Email: r.user_email, Module: r.module_code,
      Quiz: r.quiz_title, "Meilleur score": r.best_score, Tentatives: r.attempt_count,
      "Dernier passage": r.last_attempt ? format(new Date(r.last_attempt), "dd/MM/yyyy HH:mm") : "",
      Statut: r.best_score >= r.pass_score ? "Réussi" : "Échoué",
    })), "resultats-quiz");
  };

  const exportExamCSV = () => {
    downloadCSV(filteredExam.map(r => ({
      Apprenant: r.user_name, Email: r.user_email,
      Examen: r.exam_title, "Meilleur score": r.best_score, Tentatives: r.attempt_count,
      "Dernier passage": r.last_attempt ? format(new Date(r.last_attempt), "dd/MM/yyyy HH:mm") : "",
      Statut: r.best_score >= r.pass_score ? "Réussi" : "Échoué",
    })), "resultats-examens");
  };

  if (loading) return <AppLayout><div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-32" /><Skeleton className="h-64" /></div></AppLayout>;

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><BarChart3 className="w-6 h-6 text-primary" /> Résultats</h1>
          <p className="text-muted-foreground text-sm">Suivi des quiz et examens blancs</p>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5 pb-4 text-center">
              <TrendingUp className="w-6 h-6 mx-auto text-primary mb-1" />
              <p className="text-2xl font-bold">{quizPassRate}%</p>
              <p className="text-xs text-muted-foreground">Réussite quiz</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5 pb-4 text-center">
              <Brain className="w-6 h-6 mx-auto text-primary mb-1" />
              <p className="text-2xl font-bold">{avgQuizScore}%</p>
              <p className="text-xs text-muted-foreground">Moy. quiz</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5 pb-4 text-center">
              <Trophy className="w-6 h-6 mx-auto text-primary mb-1" />
              <p className="text-2xl font-bold">{examPassRate}%</p>
              <p className="text-xs text-muted-foreground">Réussite examens</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5 pb-4 text-center">
              <GraduationCap className="w-6 h-6 mx-auto text-primary mb-1" />
              <p className="text-2xl font-bold">{avgExamScore}%</p>
              <p className="text-xs text-muted-foreground">Moy. examens</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Rechercher un apprenant..." className="pl-9" value={searchFilter} onChange={(e) => setSearchFilter(e.target.value)} />
          </div>
          <Select value={moduleFilter} onValueChange={setModuleFilter}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Module" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les modules</SelectItem>
              {modules.map(m => <SelectItem key={m.id} value={m.code}>{m.code}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <Tabs defaultValue="quiz">
          <TabsList>
            <TabsTrigger value="quiz" className="gap-1"><Brain className="w-4 h-4" /> Quiz ({filteredQuiz.length})</TabsTrigger>
            <TabsTrigger value="exams" className="gap-1"><GraduationCap className="w-4 h-4" /> Examens ({filteredExam.length})</TabsTrigger>
          </TabsList>

          {/* Quiz tab */}
          <TabsContent value="quiz" className="space-y-4 mt-4">
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={exportQuizCSV}><Download className="w-4 h-4 mr-1" /> Export CSV</Button>
            </div>
            {filteredQuiz.length === 0 ? (
              <Card><CardContent className="pt-6 text-center text-sm text-muted-foreground">Aucun résultat de quiz</CardContent></Card>
            ) : (
              <div className="border rounded-lg overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Apprenant</TableHead>
                      <TableHead>Module</TableHead>
                      <TableHead>Quiz</TableHead>
                      <TableHead className="text-center">Meilleur score</TableHead>
                      <TableHead className="text-center">Tentatives</TableHead>
                      <TableHead>Dernier</TableHead>
                      <TableHead className="text-center">Statut</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredQuiz.map((r, i) => (
                      <TableRow key={i}>
                        <TableCell>
                          <div className="font-medium text-sm">{r.user_name}</div>
                          <div className="text-xs text-muted-foreground">{r.user_email}</div>
                        </TableCell>
                        <TableCell><Badge variant="outline" className="text-[10px]">{r.module_code}</Badge></TableCell>
                        <TableCell className="text-sm">{r.quiz_title}</TableCell>
                        <TableCell className="text-center">
                          <span className={`font-bold ${r.best_score >= r.pass_score ? "text-primary" : "text-destructive"}`}>{r.best_score}%</span>
                        </TableCell>
                        <TableCell className="text-center text-sm">{r.attempt_count}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {r.last_attempt ? format(new Date(r.last_attempt), "dd/MM/yy HH:mm") : "—"}
                        </TableCell>
                        <TableCell className="text-center">
                          {r.best_score >= r.pass_score
                            ? <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px]">Réussi</Badge>
                            : <Badge variant="destructive" className="text-[10px]">Échoué</Badge>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* Exams tab */}
          <TabsContent value="exams" className="space-y-4 mt-4">
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={exportExamCSV}><Download className="w-4 h-4 mr-1" /> Export CSV</Button>
            </div>
            {filteredExam.length === 0 ? (
              <Card><CardContent className="pt-6 text-center text-sm text-muted-foreground">Aucun résultat d'examen blanc</CardContent></Card>
            ) : (
              <div className="border rounded-lg overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Apprenant</TableHead>
                      <TableHead>Examen</TableHead>
                      <TableHead className="text-center">Meilleur score</TableHead>
                      <TableHead className="text-center">Tentatives</TableHead>
                      <TableHead>Dernier</TableHead>
                      <TableHead className="text-center">Statut</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredExam.map((r, i) => (
                      <TableRow key={i}>
                        <TableCell>
                          <div className="font-medium text-sm">{r.user_name}</div>
                          <div className="text-xs text-muted-foreground">{r.user_email}</div>
                        </TableCell>
                        <TableCell className="text-sm">{r.exam_title}</TableCell>
                        <TableCell className="text-center">
                          <span className={`font-bold ${r.best_score >= r.pass_score ? "text-primary" : "text-destructive"}`}>{r.best_score}%</span>
                        </TableCell>
                        <TableCell className="text-center text-sm">{r.attempt_count}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {r.last_attempt ? format(new Date(r.last_attempt), "dd/MM/yy HH:mm") : "—"}
                        </TableCell>
                        <TableCell className="text-center">
                          {r.best_score >= r.pass_score
                            ? <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px]">Réussi</Badge>
                            : <Badge variant="destructive" className="text-[10px]">Échoué</Badge>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
