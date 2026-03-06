import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GraduationCap, BookOpen, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface FormationOption {
  id: string;
  name: string;
  code: string;
  moduleCount: number;
  isPasserelle: boolean;
}

export default function ChoisirFormation() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [formations, setFormations] = useState<FormationOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      // Fetch formations for current org
      const { data: formationsData } = await supabase
        .from("formations")
        .select("id, name, code, is_active")
        .eq("is_active", true)
        .order("code");

      if (!formationsData || formationsData.length === 0) {
        setLoading(false);
        return;
      }

      // Count modules per formation
      const formationIds = formationsData.map((f) => f.id);
      const { data: fmData } = await supabase
        .from("formation_modules")
        .select("formation_id, module_id")
        .in("formation_id", formationIds);

      const countMap = new Map<string, number>();
      (fmData ?? []).forEach((fm: any) => {
        countMap.set(fm.formation_id, (countMap.get(fm.formation_id) ?? 0) + 1);
      });

      const options: FormationOption[] = formationsData.map((f) => {
        const isPasserelle = f.code.startsWith("passerelle");
        return {
          id: f.id,
          name: f.name,
          code: f.code,
          moduleCount: countMap.get(f.id) ?? 0,
          isPasserelle,
        };
      });

      // Sort: initiales first, passerelles second
      options.sort((a, b) => {
        if (a.isPasserelle !== b.isPasserelle) return a.isPasserelle ? 1 : -1;
        return a.code.localeCompare(b.code);
      });

      setFormations(options);
      setLoading(false);
    };
    load();
  }, [user]);

  const handleContinue = async () => {
    if (!selectedId) return;
    setSubmitting(true);
    const { error } = await supabase.rpc("create_enrollment_and_set_active", {
      p_formation_id: selectedId,
    });
    if (error) {
      toast.error(error.message);
      setSubmitting(false);
      return;
    }
    toast.success("Formation sélectionnée !");
    navigate("/apprenant/modules", { replace: true });
  };

  const getLabel = (f: FormationOption) => {
    if (f.isPasserelle) {
      return `${f.name} — ${f.moduleCount} module${f.moduleCount > 1 ? "s" : ""} spécifique${f.moduleCount > 1 ? "s" : ""}`;
    }
    return `${f.name} — ${f.moduleCount} module${f.moduleCount > 1 ? "s" : ""}`;
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6 pb-20 md:pb-0 max-w-2xl mx-auto">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-6 w-96" />
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-8 pb-20 md:pb-0 max-w-2xl mx-auto">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <GraduationCap className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">Choisir ma formation</h1>
          <p className="text-muted-foreground">
            Sélectionnez la formation que vous souhaitez suivre
          </p>
        </div>

        {formations.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-muted-foreground">
                Aucune formation disponible. Contactez votre centre de formation.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {/* Initiales */}
            {formations.some((f) => !f.isPasserelle) && (
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">
                Formations initiales
              </p>
            )}
            {formations
              .filter((f) => !f.isPasserelle)
              .map((f) => (
                <Card
                  key={f.id}
                  className={`cursor-pointer transition-all border-2 ${
                    selectedId === f.id
                      ? "border-primary bg-primary/5 shadow-md"
                      : "border-transparent hover:border-muted-foreground/20 hover:shadow-sm"
                  }`}
                  onClick={() => setSelectedId(f.id)}
                >
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{f.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {f.moduleCount} module{f.moduleCount > 1 ? "s" : ""}
                      </p>
                    </div>
                    <Badge variant={selectedId === f.id ? "default" : "outline"}>
                      Initiale
                    </Badge>
                  </CardContent>
                </Card>
              ))}

            {/* Passerelles */}
            {formations.some((f) => f.isPasserelle) && (
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1 mt-6">
                Passerelles
              </p>
            )}
            {formations
              .filter((f) => f.isPasserelle)
              .map((f) => (
                <Card
                  key={f.id}
                  className={`cursor-pointer transition-all border-2 ${
                    selectedId === f.id
                      ? "border-primary bg-primary/5 shadow-md"
                      : "border-transparent hover:border-muted-foreground/20 hover:shadow-sm"
                  }`}
                  onClick={() => setSelectedId(f.id)}
                >
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-secondary/50 flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5 text-secondary-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{f.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {f.moduleCount} module{f.moduleCount > 1 ? "s" : ""} spécifique{f.moduleCount > 1 ? "s" : ""}
                      </p>
                    </div>
                    <Badge variant={selectedId === f.id ? "default" : "secondary"}>
                      Passerelle
                    </Badge>
                  </CardContent>
                </Card>
              ))}
          </div>
        )}

        {formations.length > 0 && (
          <div className="flex justify-center pt-2">
            <Button
              size="lg"
              disabled={!selectedId || submitting}
              onClick={handleContinue}
              className="min-w-[200px]"
            >
              {submitting ? "Inscription en cours..." : "Continuer"}
              {!submitting && <ArrowRight className="w-4 h-4 ml-2" />}
            </Button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
