import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BookOpen, CheckCircle, PlayCircle, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface CourseItem {
  id: string;
  title: string;
  completed: boolean;
}

interface ModuleGroup {
  name: string;
  courses: CourseItem[];
}

export default function ApprenantCours() {
  const { user } = useAuth();
  const [modules, setModules] = useState<ModuleGroup[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      // Get user's formation
      const { data: profile } = await supabase
        .from("profiles")
        .select("formation_type")
        .eq("user_id", user.id)
        .single();

      const formationType = profile?.formation_type ?? "vtc";

      const { data: courses } = await supabase
        .from("courses")
        .select("id, title, module, sort_order")
        .eq("formation_type", formationType)
        .order("module")
        .order("sort_order");

      const { data: progress } = await supabase
        .from("course_progress")
        .select("course_id, completed")
        .eq("user_id", user.id);

      const completedSet = new Set(
        (progress ?? []).filter((p) => p.completed).map((p) => p.course_id)
      );

      // Group by module
      const moduleMap = new Map<string, CourseItem[]>();
      (courses ?? []).forEach((c) => {
        if (!moduleMap.has(c.module)) moduleMap.set(c.module, []);
        moduleMap.get(c.module)!.push({
          id: c.id,
          title: c.title,
          completed: completedSet.has(c.id),
        });
      });

      setModules(Array.from(moduleMap.entries()).map(([name, courses]) => ({ name, courses })));
      setLoading(false);
    };
    fetch();
  }, [user]);

  const handleToggle = async (courseId: string, currentlyCompleted: boolean) => {
    if (!user) return;
    if (currentlyCompleted) {
      // Mark as not completed
      await supabase
        .from("course_progress")
        .delete()
        .eq("user_id", user.id)
        .eq("course_id", courseId);
    } else {
      // Mark as completed
      await supabase.from("course_progress").upsert({
        user_id: user.id,
        course_id: courseId,
        completed: true,
        completed_at: new Date().toISOString(),
      }, { onConflict: "user_id,course_id" });
    }
    // Refresh
    setModules((prev) =>
      prev.map((m) => ({
        ...m,
        courses: m.courses.map((c) =>
          c.id === courseId ? { ...c, completed: !currentlyCompleted } : c
        ),
      }))
    );
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6 pb-20 md:pb-0">
          <Skeleton className="h-8 w-48" />
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-40" />)}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <Alert className="border-info/20 bg-info/5 text-info">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Nouveau parcours disponible</AlertTitle>
          <AlertDescription className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
            Cette page (version legacy) est conservée temporairement. Découvrez le nouveau système de modules.
            <Link to="/apprenant/modules">
              <Button variant="outline" size="sm" className="w-full sm:w-auto">
                Voir mes modules
              </Button>
            </Link>
          </AlertDescription>
        </Alert>

        <div>
          <h1 className="text-2xl font-bold">Mes cours (Legacy)</h1>
          <p className="text-muted-foreground">Ancienne version de suivi</p>
        </div>

        {modules.length === 0 ? (
          <Card><CardContent className="pt-5 pb-4"><p className="text-sm text-muted-foreground">Aucun cours disponible pour votre formation</p></CardContent></Card>
        ) : (
          modules.map((mod, mi) => (
            <Card key={mi}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-primary" />
                  {mod.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {mod.courses.map((course) => (
                  <div
                    key={course.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted hover:bg-accent transition-colors cursor-pointer"
                    onClick={() => handleToggle(course.id, course.completed)}
                  >
                    <div className="flex items-center gap-3">
                      {course.completed ? (
                        <CheckCircle className="w-5 h-5 text-success" />
                      ) : (
                        <PlayCircle className="w-5 h-5 text-muted-foreground" />
                      )}
                      <span className="text-sm font-medium">{course.title}</span>
                    </div>
                    <Badge variant={course.completed ? "default" : "outline"}>
                      {course.completed ? "Terminé" : "À voir"}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </AppLayout>
  );
}
