import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BookOpen, MoreVertical, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";

interface CourseRow {
  id: string;
  title: string;
  module: string;
  formation_type: string;
  sort_order: number;
}

const formationColors: Record<string, string> = {
  vtc: "bg-primary text-primary-foreground",
  taxi: "bg-secondary text-secondary-foreground",
  vmdtr: "bg-info text-info-foreground",
};

export default function AdminCours() {
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("courses")
        .select("id, title, module, formation_type, sort_order")
        .order("formation_type")
        .order("module")
        .order("sort_order");
      setCourses(data ?? []);
      setLoading(false);
    };
    fetch();
  }, []);

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16" />)}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <Alert className="border-info/20 bg-info/5 text-info">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Nouveau studio de création</AlertTitle>
          <AlertDescription className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
            Cette page (version legacy) est conservée temporairement. Gérez désormais le contenu via le Studio.
            <Link to="/admin/modules">
              <Button variant="outline" size="sm" className="w-full sm:w-auto">
                Ouvrir le Studio
              </Button>
            </Link>
          </AlertDescription>
        </Alert>

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Gestion des cours (Legacy)</h1>
            <p className="text-muted-foreground">{courses.length} cours configurés (ancien modèle)</p>
          </div>
        </div>

        {courses.length === 0 ? (
          <Card><CardContent className="pt-5 pb-4"><p className="text-sm text-muted-foreground">Aucun cours créé</p></CardContent></Card>
        ) : (
          <div className="space-y-3">
            {courses.map((c) => (
              <Card key={c.id}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                        <BookOpen className="w-5 h-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{c.title}</p>
                        <p className="text-xs text-muted-foreground">Module : {c.module}</p>
                      </div>
                    </div>
                    <Badge className={formationColors[c.formation_type] ?? "bg-muted text-muted-foreground"}>
                      {c.formation_type.toUpperCase()}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
