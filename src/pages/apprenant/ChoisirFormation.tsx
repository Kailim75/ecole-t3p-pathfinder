import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { GraduationCap, BookOpen, ArrowRight, ArrowLeft, ShieldAlert } from "lucide-react";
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
  const [showPasserelles, setShowPasserelles] = useState(false);
  const [hasExistingEnrollment, setHasExistingEnrollment] = useState(false);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      // Check if user already has any enrollment (active or not)
      const { data: existingEnrollments } = await supabase
        .from("enrollments")
        .select("id")
        .eq("user_id", user.id)
        .limit(1);

      if (existingEnrollments && existingEnrollments.length > 0) {
        setHasExistingEnrollment(true);
        setLoading(false);
        return;
      }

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

  const initialeFormations = formations.filter((f) => !f.isPasserelle);
  const passerelleFormations = formations.filter((f) => f.isPasserelle);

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

  // Block re-selection if user already has an enrollment
  if (hasExistingEnrollment) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] max-w-md mx-auto text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center">
            <ShieldAlert className="w-8 h-8 text-muted-foreground" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold">Changement non autorisé</h1>
            <p className="text-muted-foreground">
              Vous avez déjà une inscription. Contactez votre centre de formation pour changer de parcours.
            </p>
          </div>
          <Button variant="outline" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Retour
          </Button>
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
            {initialeFormations.length > 0 && (
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">
                Formations initiales
              </p>
            )}
            {initialeFormations.map((f) => (
              <FormationCard
                key={f.id}
                formation={f}
                selected={selectedId === f.id}
                onSelect={() => setSelectedId(f.id)}
              />
            ))}

            {/* Passerelle toggle */}
            {passerelleFormations.length > 0 && (
              <div className="flex items-center gap-3 pt-4 px-1">
                <Switch
                  id="passerelle-toggle"
                  checked={showPasserelles}
                  onCheckedChange={(checked) => {
                    setShowPasserelles(checked);
                    // Deselect if a passerelle was selected and toggle is turned off
                    if (!checked && selectedId) {
                      const sel = formations.find((f) => f.id === selectedId);
                      if (sel?.isPasserelle) setSelectedId(null);
                    }
                  }}
                />
                <Label htmlFor="passerelle-toggle" className="text-sm cursor-pointer">
                  Je suis en passerelle (j'ai déjà une équivalence)
                </Label>
              </div>
            )}

            {/* Passerelles (conditionally shown) */}
            {showPasserelles && passerelleFormations.length > 0 && (
              <>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1 mt-4">
                  Passerelles
                </p>
                {passerelleFormations.map((f) => (
                  <FormationCard
                    key={f.id}
                    formation={f}
                    selected={selectedId === f.id}
                    onSelect={() => setSelectedId(f.id)}
                    variant="passerelle"
                  />
                ))}
              </>
            )}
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

function FormationCard({
  formation,
  selected,
  onSelect,
  variant = "initiale",
}: {
  formation: FormationOption;
  selected: boolean;
  onSelect: () => void;
  variant?: "initiale" | "passerelle";
}) {
  const isPasserelle = variant === "passerelle";
  return (
    <Card
      className={`cursor-pointer transition-all border-2 ${
        selected
          ? "border-primary bg-primary/5 shadow-md"
          : "border-transparent hover:border-muted-foreground/20 hover:shadow-sm"
      }`}
      onClick={onSelect}
    >
      <CardContent className="p-4 flex items-center gap-4">
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
            isPasserelle ? "bg-secondary/50" : "bg-primary/10"
          }`}
        >
          <BookOpen
            className={`w-5 h-5 ${isPasserelle ? "text-secondary-foreground" : "text-primary"}`}
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm">{formation.name}</p>
          <p className="text-xs text-muted-foreground">
            {formation.moduleCount} module{formation.moduleCount > 1 ? "s" : ""}
            {isPasserelle
              ? ` spécifique${formation.moduleCount > 1 ? "s" : ""}`
              : ""}
          </p>
        </div>
        <Badge variant={selected ? "default" : isPasserelle ? "secondary" : "outline"}>
          {isPasserelle ? "Passerelle" : "Initiale"}
        </Badge>
      </CardContent>
    </Card>
  );
}
