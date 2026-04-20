import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Layers, Check, RotateCcw, Eye, ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

type Formation = "taxi" | "vtc" | "vmdtr";

interface Flashcard {
  id: string;
  front: string;
  back_essential: string;
  back_key_points: string[];
  back_trap: string | null;
  back_tip: string | null;
  module: string;
}

type CardStatus = "unseen" | "known" | "review";

export default function ApprenantFlashcards() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [formation, setFormation] = useState<Formation>("vtc");
  const [modules, setModules] = useState<string[]>([]);
  const [selectedModule, setSelectedModule] = useState("all");
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [statusMap, setStatusMap] = useState<Record<string, CardStatus>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [started, setStarted] = useState(false);
  const [filter, setFilter] = useState<"all" | "review" | "unseen">("all");

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: profile } = await supabase.from("profiles").select("formation_type").eq("user_id", user.id).single();
      if (profile?.formation_type) {
        setFormation(profile.formation_type as Formation);
      }
      setLoading(false);
    })();
  }, [user]);

  // Load modules
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("flashcards").select("module").eq("formation_type", formation);
      setModules([...new Set((data ?? []).map(f => f.module))]);
      setSelectedModule("all");
    })();
  }, [formation]);

  const loadCards = async () => {
    if (!user) return;
    let query = supabase.from("flashcards").select("*").eq("formation_type", formation).order("sort_order");
    if (selectedModule !== "all") query = query.eq("module", selectedModule);

    const { data } = await query;
    const mapped: Flashcard[] = (data ?? []).map(f => ({
      id: f.id,
      front: f.front,
      back_essential: f.back_essential,
      back_key_points: Array.isArray(f.back_key_points) ? f.back_key_points : [],
      back_trap: f.back_trap,
      back_tip: f.back_tip,
      module: f.module,
    }));

    // Load progress
    const { data: progress } = await supabase.from("flashcard_progress").select("flashcard_id, status").eq("user_id", user.id);
    const sm: Record<string, CardStatus> = {};
    (progress ?? []).forEach(p => { sm[p.flashcard_id] = p.status as CardStatus; });
    setStatusMap(sm);
    setCards(mapped);
    setCurrentIdx(0);
    setFlipped(false);
    setStarted(true);
  };

  const filteredCards = cards.filter(c => {
    if (filter === "all") return true;
    const s = statusMap[c.id] ?? "unseen";
    return s === filter;
  });

  const currentCard = filteredCards[currentIdx];

  const markCard = async (status: "known" | "review") => {
    if (!user || !currentCard) return;
    const existing = statusMap[currentCard.id];

    if (existing) {
      await supabase.from("flashcard_progress").update({ status, last_reviewed_at: new Date().toISOString() }).eq("user_id", user.id).eq("flashcard_id", currentCard.id);
    } else {
      await supabase.from("flashcard_progress").insert({ user_id: user.id, flashcard_id: currentCard.id, status });
    }
    setStatusMap(prev => ({ ...prev, [currentCard.id]: status }));

    // Auto next
    if (currentIdx < filteredCards.length - 1) {
      setCurrentIdx(i => i + 1);
      setFlipped(false);
    }
  };

  const knownCount = cards.filter(c => statusMap[c.id] === "known").length;
  const reviewCount = cards.filter(c => statusMap[c.id] === "review").length;
  const unseenCount = cards.length - knownCount - reviewCount;
  const progressPct = cards.length > 0 ? Math.round((knownCount / cards.length) * 100) : 0;

  if (loading) {
    return <AppLayout><div className="space-y-4 pb-20 md:pb-0"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div></AppLayout>;
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0 max-w-2xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Layers className="w-6 h-6 text-primary" /> Flashcards
          </h1>
          <p className="text-muted-foreground text-sm">Mémorisez les points essentiels de chaque module</p>
        </div>

        {!started ? (
          <Card>
            <CardHeader><CardTitle className="text-lg">Choisir un module</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block">Formation</label>
                <Select value={formation} onValueChange={(v) => setFormation(v as Formation)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="taxi">Taxi</SelectItem>
                    <SelectItem value="vtc">VTC</SelectItem>
                    <SelectItem value="vmdtr">VMDTR</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Module</label>
                <Select value={selectedModule} onValueChange={setSelectedModule}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les modules</SelectItem>
                    {modules.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Button className="w-full" onClick={loadCards}>
                <Layers className="w-4 h-4 mr-2" /> Commencer
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {/* Progress bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Progression : {progressPct}%</span>
                <span>{knownCount} acquis · {reviewCount} à revoir · {unseenCount} restant</span>
              </div>
              <Progress value={progressPct} className="h-2" />
            </div>

            {/* Filter tabs */}
            <div className="flex gap-2">
              {[
                { key: "all" as const, label: `Tout (${cards.length})` },
                { key: "review" as const, label: `À revoir (${reviewCount})` },
                { key: "unseen" as const, label: `Non vues (${unseenCount})` },
              ].map(f => (
                <Button key={f.key} variant={filter === f.key ? "default" : "outline"} size="sm" onClick={() => { setFilter(f.key); setCurrentIdx(0); setFlipped(false); }}>
                  {f.label}
                </Button>
              ))}
            </div>

            {filteredCards.length === 0 ? (
              <Card><CardContent className="pt-5 text-center py-8">
                <p className="text-muted-foreground">Aucune carte dans cette catégorie</p>
                <Button variant="outline" className="mt-3" onClick={() => setStarted(false)}>
                  <RotateCcw className="w-4 h-4 mr-1" /> Retour
                </Button>
              </CardContent></Card>
            ) : currentCard && (
              <>
                <div className="text-center text-xs text-muted-foreground">
                  Carte {currentIdx + 1} / {filteredCards.length}
                </div>

                {/* Flashcard with flip */}
                <div
                  className="cursor-pointer perspective-1000"
                  onClick={() => setFlipped(!flipped)}
                  style={{ perspective: "1000px" }}
                >
                  <div
                    className="relative w-full transition-transform duration-500"
                    style={{
                      transformStyle: "preserve-3d",
                      transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
                      minHeight: "250px",
                    }}
                  >
                    {/* Front */}
                    <Card
                      className="absolute inset-0"
                      style={{ backfaceVisibility: "hidden" }}
                    >
                      <CardContent className="pt-6 flex flex-col items-center justify-center h-full min-h-[250px]">
                        <Eye className="w-6 h-6 text-muted-foreground mb-3" />
                        <p className="text-lg font-semibold text-center">{currentCard.front}</p>
                        <p className="text-xs text-muted-foreground mt-4">Cliquer pour retourner</p>
                      </CardContent>
                    </Card>

                    {/* Back */}
                    <Card
                      className="absolute inset-0"
                      style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
                    >
                      <CardContent className="pt-6 space-y-3 min-h-[250px]">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Essentiel</p>
                          <p className="text-sm mt-1">{currentCard.back_essential}</p>
                        </div>
                        {currentCard.back_key_points.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Points clés</p>
                            <ul className="list-disc list-inside text-sm mt-1 space-y-0.5">
                              {currentCard.back_key_points.map((p, i) => <li key={i}>{p}</li>)}
                            </ul>
                          </div>
                        )}
                        {currentCard.back_trap && (
                          <div className="p-2 rounded bg-destructive/10 text-sm">
                            <strong className="text-destructive">⚠ Piège :</strong> {currentCard.back_trap}
                          </div>
                        )}
                        {currentCard.back_tip && (
                          <div className="p-2 rounded bg-accent text-sm">
                            <strong className="text-accent-foreground">💡 Astuce :</strong> {currentCard.back_tip}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  <Button variant="outline" size="icon" disabled={currentIdx === 0} onClick={() => { setCurrentIdx(i => i - 1); setFlipped(false); }}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button variant="outline" className="flex-1 border-destructive/50 text-destructive hover:bg-destructive/10" onClick={() => markCard("review")}>
                    À revoir
                  </Button>
                  <Button className="flex-1 bg-[hsl(var(--success))] hover:bg-[hsl(var(--success))]/90 text-[hsl(var(--success-foreground))]" onClick={() => markCard("known")}>
                    <Check className="w-4 h-4 mr-1" /> Je sais
                  </Button>
                  <Button variant="outline" size="icon" disabled={currentIdx >= filteredCards.length - 1} onClick={() => { setCurrentIdx(i => i + 1); setFlipped(false); }}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>

                <Button variant="ghost" className="w-full text-muted-foreground" onClick={() => setStarted(false)}>
                  <RotateCcw className="w-4 h-4 mr-1" /> Changer de module
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
