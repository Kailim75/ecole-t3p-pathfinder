import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Upload, FileText, MessageSquare } from "lucide-react";

const exercices = [
  { title: "Calcul de tarif", status: "corrige", grade: 16, feedback: "Bon travail, attention aux arrondis." },
  { title: "Itinéraire Paris-Orly", status: "en_attente", grade: null, feedback: null },
  { title: "Étude de cas VTC", status: "corrige", grade: 12, feedback: "Développez davantage la partie réglementaire." },
];

export default function ApprenantExercices() {
  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Mes exercices</h1>
            <p className="text-muted-foreground">Envoyez vos travaux et consultez vos notes</p>
          </div>
          <Button>
            <Upload className="w-4 h-4 mr-2" />
            Envoyer
          </Button>
        </div>

        <div className="space-y-4">
          {exercices.map((ex, i) => (
            <Card key={i}>
              <CardContent className="pt-5 pb-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    <h3 className="font-medium">{ex.title}</h3>
                  </div>
                  <Badge
                    variant={ex.status === "corrige" ? "default" : "secondary"}
                  >
                    {ex.status === "corrige" ? "Corrigé" : "En attente"}
                  </Badge>
                </div>
                {ex.status === "corrige" && (
                  <div className="space-y-2 mt-3 p-3 bg-muted rounded-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Note</span>
                      <span className="font-bold text-lg">{ex.grade}/20</span>
                    </div>
                    {ex.feedback && (
                      <div className="flex items-start gap-2">
                        <MessageSquare className="w-4 h-4 text-muted-foreground mt-0.5" />
                        <p className="text-sm text-muted-foreground">{ex.feedback}</p>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
