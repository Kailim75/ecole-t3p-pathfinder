import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface Lesson {
  id: string;
  title: string;
  order_index: number;
  content_markdown: string;
  estimated_minutes: number | null;
  status: "not_started" | "in_progress" | "completed";
  progress_id: string | null;
}

export interface ModuleQuiz {
  id: string;
  title: string;
  question_count: number;
  pass_score: number;
  best_score: number | null;
  attempts: number;
}

export interface ModulePlayerData {
  moduleName: string;
  moduleCode: string;
  moduleDescription: string;
  enrollmentId: string | null;
  orgId: string | null;
  lessons: Lesson[];
  quiz: ModuleQuiz | null;
  hasPdf: boolean;
  pdfUrl: string | null;
  pdfLoading: boolean;
  pdfError: string | null;
  watermarkText: string;
  loading: boolean;
  denied: boolean;
  progressPercent: number;
  completedLessons: number;
  totalLessons: number;
  totalMinutes: number;
  activeLessonId: string | null;
  setActiveLessonId: (id: string | null) => void;
  markLessonCompleted: (lessonId: string) => Promise<void>;
  loadPdf: () => Promise<boolean>;
  handleDownload: () => Promise<void>;
}

export function useModulePlayerData(moduleId: string | undefined): ModulePlayerData {
  const { user } = useAuth();
  const [moduleName, setModuleName] = useState("");
  const [moduleCode, setModuleCode] = useState("");
  const [moduleDescription, setModuleDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [quiz, setQuiz] = useState<ModuleQuiz | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);

  // PDF
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [hasPdf, setHasPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [watermarkText, setWatermarkText] = useState("");

  const toAbsoluteStorageUrl = useCallback((signedUrl: string) => {
    if (signedUrl.startsWith("http://") || signedUrl.startsWith("https://")) return signedUrl;
    const base = (import.meta.env.VITE_SUPABASE_URL ?? "").replace(/\/$/, "");
    const path = signedUrl.startsWith("/") ? signedUrl : `/${signedUrl}`;
    return `${base}/storage/v1${path}`;
  }, []);

  const getPublishedCourseAsset = async (mid: string) => {
    const { data: primary } = await supabase
      .from("module_assets")
      .select("id, storage_path")
      .eq("module_id", mid)
      .eq("asset_type", "course_pdf")
      .eq("is_primary", true)
      .eq("status", "published")
      .maybeSingle();
    if (primary?.storage_path) return primary;
    const { data: fallback } = await supabase
      .from("module_assets")
      .select("id, storage_path")
      .eq("module_id", mid)
      .eq("asset_type", "course_pdf")
      .eq("status", "published")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return fallback ?? null;
  };

  const loadPdf = useCallback(async () => {
    if (!user || !moduleId) return false;
    setPdfLoading(true);
    setPdfError(null);
    try {
      const asset = await getPublishedCourseAsset(moduleId);
      setHasPdf(!!asset?.storage_path);
      if (!asset?.storage_path) { setPdfUrl(null); return false; }
      const { data: signedData, error } = await supabase.storage
        .from("course-pdfs")
        .createSignedUrl(asset.storage_path, 300);
      if (error || !signedData?.signedUrl) throw error ?? new Error("signed_url_unavailable");
      const absoluteUrl = toAbsoluteStorageUrl(signedData.signedUrl);
      // Fetch as blob to avoid Chrome cross-origin iframe blocking
      const resp = await fetch(absoluteUrl);
      if (!resp.ok) throw new Error("pdf_fetch_failed");
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      setPdfUrl(blobUrl);
      if (orgId) {
        await supabase.from("audit_content_access").insert({
          org_id: orgId, user_id: user.id, module_id: moduleId,
          asset_id: asset.id, action: "open",
        });
      }
      return true;
    } catch {
      setPdfUrl(null);
      setPdfError("Le PDF n'a pas pu se charger.");
      return false;
    } finally {
      setPdfLoading(false);
    }
  }, [user, moduleId, orgId]);

  const handleDownload = useCallback(async () => {
    if (!moduleId || !orgId || !user) return;
    try {
      const asset = await getPublishedCourseAsset(moduleId);
      if (!asset?.storage_path) return;
      const { data, error } = await supabase.storage.from("course-pdfs").createSignedUrl(asset.storage_path, 60);
      if (error || !data?.signedUrl) return;
      await supabase.from("audit_content_access").insert({
        org_id: orgId, user_id: user.id, module_id: moduleId,
        asset_id: asset.id, action: "download",
      });
      window.open(toAbsoluteStorageUrl(data.signedUrl), "_blank");
    } catch { /* non-critical */ }
  }, [moduleId, orgId, user, toAbsoluteStorageUrl]);

  const markLessonCompleted = useCallback(async (lessonId: string) => {
    if (!enrollmentId || !moduleId || !orgId || !user) return;
    const lesson = lessons.find(l => l.id === lessonId);
    if (!lesson) return;

    if (lesson.progress_id) {
      await supabase.from("lesson_progress")
        .update({ status: "completed", completed_at: new Date().toISOString() })
        .eq("id", lesson.progress_id);
    } else {
      await supabase.from("lesson_progress").insert({
        org_id: orgId,
        enrollment_id: enrollmentId,
        module_id: moduleId,
        lesson_id: lessonId,
        status: "completed",
        completed_at: new Date().toISOString(),
      });
    }

    setLessons(prev => {
      const updated = prev.map(l =>
        l.id === lessonId ? { ...l, status: "completed" as const } : l
      );
      // Auto-advance to next lesson
      const currentIdx = updated.findIndex(l => l.id === lessonId);
      const next = updated.find((l, i) => i > currentIdx && l.status !== "completed");
      if (next) setActiveLessonId(next.id);
      return updated;
    });

    // Update module_progress
    const newCompleted = lessons.filter(l => l.id === lessonId || l.status === "completed").length;
    const newPercent = Math.round((newCompleted / lessons.length) * 100);
    const { data: mp } = await supabase.from("module_progress")
      .select("id")
      .eq("enrollment_id", enrollmentId)
      .eq("module_id", moduleId)
      .maybeSingle();
    if (mp) {
      await supabase.from("module_progress").update({
        progress_percent: newPercent,
        status: newPercent >= 100 ? "completed" : "in_progress",
        last_seen_at: new Date().toISOString(),
      }).eq("id", mp.id);
    }
  }, [enrollmentId, moduleId, orgId, user, lessons]);

  useEffect(() => {
    if (!user || !moduleId) return;
    const load = async () => {
      // Get enrollment
      const { data: ctx } = await supabase.from("user_training_context").select("active_enrollment_id").eq("user_id", user.id).maybeSingle();
      let eid = ctx?.active_enrollment_id;
      if (!eid) {
        const { data: fb } = await supabase.from("enrollments").select("id").eq("user_id", user.id).eq("status", "active").order("created_at", { ascending: false }).limit(1).maybeSingle();
        eid = fb?.id;
      }
      if (!eid) { setDenied(true); setLoading(false); return; }
      setEnrollmentId(eid);

      const { data: enrollment } = await supabase.from("enrollments").select("org_id, formation_id").eq("id", eid).single();
      if (!enrollment) { setDenied(true); setLoading(false); return; }
      setOrgId(enrollment.org_id);

      const { data: fmCheck } = await supabase.from("formation_modules").select("id").eq("formation_id", enrollment.formation_id).eq("module_id", moduleId).maybeSingle();
      if (!fmCheck) { setDenied(true); setLoading(false); return; }

      // Module info
      const { data: mod } = await supabase.from("modules").select("title, code, description").eq("id", moduleId).single();
      setModuleName(mod?.title ?? "Module");
      setModuleCode(mod?.code ?? "");
      setModuleDescription(mod?.description ?? "");

      // Profile for watermark
      const { data: profile } = await supabase.from("profiles").select("first_name, last_name").eq("user_id", user.id).maybeSingle();
      const userName = profile ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim() : "";
      setWatermarkText(`Ecole T3P • ${userName} • ${user.email ?? ""} • ${new Date().toLocaleDateString("fr-FR")}`);

      // Lessons
      const { data: lessonsData } = await supabase
        .from("module_lessons")
        .select("id, title, order_index, content_markdown, estimated_minutes")
        .eq("module_id", moduleId)
        .eq("is_published", true)
        .order("order_index");

      const { data: progressData } = await supabase
        .from("lesson_progress")
        .select("id, lesson_id, status")
        .eq("enrollment_id", eid)
        .eq("module_id", moduleId);

      const progressMap = new Map((progressData ?? []).map(p => [p.lesson_id, p]));
      const lessonList: Lesson[] = (lessonsData ?? []).map(l => {
        const prog = progressMap.get(l.id);
        return {
          id: l.id,
          title: l.title,
          order_index: l.order_index,
          content_markdown: l.content_markdown ?? "",
          estimated_minutes: l.estimated_minutes,
          status: (prog?.status as Lesson["status"]) ?? "not_started",
          progress_id: prog?.id ?? null,
        };
      });
      setLessons(lessonList);

      // Smart resume: set active to first uncompleted lesson
      const firstUncompleted = lessonList.find(l => l.status !== "completed");
      setActiveLessonId(firstUncompleted?.id ?? lessonList[0]?.id ?? null);

      // PDF
      const asset = await getPublishedCourseAsset(moduleId);
      setHasPdf(!!asset?.storage_path);

      // Quiz
      const { data: quizData } = await supabase.from("qcm_quizzes")
        .select("id, title, pass_score")
        .eq("module_id", moduleId)
        .eq("is_published", true)
        .limit(1)
        .maybeSingle();

      if (quizData) {
        const { count: qCount } = await supabase.from("qcm_questions").select("id", { count: "exact", head: true }).eq("module_id", moduleId).eq("status", "published");
        const { data: attempts } = await supabase.from("qcm_attempts").select("id, score").eq("exam_id", quizData.id).eq("user_id", user.id).not("completed_at", "is", null);
        const scores = (attempts ?? []).map(a => a.score).filter((s): s is number => s !== null);
        setQuiz({
          id: quizData.id,
          title: quizData.title,
          question_count: qCount ?? 0,
          pass_score: quizData.pass_score,
          best_score: scores.length > 0 ? Math.max(...scores) : null,
          attempts: attempts?.length ?? 0,
        });
      }

      setLoading(false);
    };
    load();
  }, [user, moduleId]);

  const completedCount = lessons.filter(l => l.status === "completed").length;
  const totalMinutes = lessons.reduce((acc, l) => acc + (l.estimated_minutes ?? 0), 0);
  const progressPercent = lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0;

  return {
    moduleName, moduleCode, moduleDescription,
    enrollmentId, orgId,
    lessons, quiz, hasPdf, pdfUrl, pdfLoading, pdfError, watermarkText,
    loading, denied,
    progressPercent, completedLessons: completedCount, totalLessons: lessons.length, totalMinutes,
    activeLessonId, setActiveLessonId,
    markLessonCompleted, loadPdf, handleDownload,
  };
}
