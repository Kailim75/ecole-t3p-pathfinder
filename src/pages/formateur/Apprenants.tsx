import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Apprenant {
  user_id: string;
  name: string;
  formation: string;
  progress: number;
  niveau: "vert" | "orange" | "rouge";
  lastSeen: string;
}

export default function FormateurApprenants() {
  const [apprenants, setApprenants] = useState<Apprenant[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchApprenants = async () => {
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "apprenant");

      const apprenantIds = (roles ?? []).map((r) => r.user_id);
      if (apprenantIds.length === 0) {
        setLoading(false);
        return;
      }

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, formation_type, is_active, updated_at")
        .in("user_id", apprenantIds);

      // Module progress per student (canonical model)
      const { data: moduleProgress } = await supabase
        .from("module_progress")
        .select("enrollment_id, progress_percent, enrollment:enrollments(user_id)");

      const progressMap = new Map<string, { total: number; count: number }>();
      (moduleProgress ?? []).forEach((mp: any) => {
        const uid = mp.enrollment?.user_id;
        if (!uid) return;
        const existing = progressMap.get(uid) ?? { total: 0, count: 0 };
        existing.total += mp.progress_percent ?? 0;
        existing.count += 1;
        progressMap.set(uid, existing);
      });

      const now = new Date();
      const list: Apprenant[] = (profiles ?? []).map((p) => {
        const completed = progressMap.get(p.user_id) ?? 0;
        const pct = Math.round((completed / totalCourses) * 100);
        const updatedAt = new Date(p.updated_at);
        const diffDays = Math.floor((now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60 * 24));
        const lastSeen =
          diffDays === 0 ? "Aujourd'hui" : diffDays === 1 ? "Hier" : `${diffDays} jours`;

        const formationLabels: Record<string, string> = { taxi: "Taxi", vtc: "VTC", vmdtr: "VMDTR" };

        return {
          user_id: p.user_id,
          name: `${p.first_name} ${p.last_name}`.trim() || "Sans nom",
          formation: p.formation_type ? formationLabels[p.formation_type] ?? p.formation_type : "Non défini",
          progress: pct,
          niveau: pct >= 70 ? "vert" : pct >= 40 ? "orange" : "rouge",
          lastSeen,
        };
      });

      setApprenants(list);
      setLoading(false);
    };

    fetchApprenants();
  }, []);

  const filtered = apprenants.filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Apprenants</h1>
            <p className="text-muted-foreground">
              {loading ? "Chargement..." : `${apprenants.length} élève(s)`}
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            placeholder="Rechercher un apprenant..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {!loading && filtered.length === 0 && (
          <p className="text-sm text-muted-foreground">Aucun apprenant trouvé</p>
        )}

        <div className="space-y-3">
          {filtered.map((a) => (
            <Card key={a.user_id}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                      {a.name.split(" ").map((n) => n[0]).join("")}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{a.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {a.formation} · Dernière connexion : {a.lastSeen}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right hidden sm:block">
                      <p className="text-sm font-bold">{a.progress}%</p>
                      <Badge
                        className={
                          a.niveau === "vert"
                            ? "bg-success text-success-foreground"
                            : a.niveau === "orange"
                            ? "bg-warning text-warning-foreground"
                            : "bg-destructive text-destructive-foreground"
                        }
                      >
                        {a.niveau === "vert" ? "Prêt" : a.niveau === "orange" ? "En cours" : "À risque"}
                      </Badge>
                    </div>
                    <Button variant="outline" size="sm">
                      <Eye className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
