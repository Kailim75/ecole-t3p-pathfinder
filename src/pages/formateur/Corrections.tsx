import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileText, MessageSquare, Send } from "lucide-react";

const submissions = [
  { student: "Marie Dupont", exercise: "Calcul de tarif", submittedAt: "Il y a 2h" },
  { student: "Ahmed Benali", exercise: "Itinéraire Paris-Orly", submittedAt: "Il y a 1 jour" },
  { student: "Lucas Bernard", exercise: "Étude de cas VTC", submittedAt: "Il y a 2 jours" },
];

export default function FormateurCorrections() {
  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Corrections</h1>
          <p className="text-muted-foreground">{submissions.length} exercices en attente</p>
        </div>

        <div className="space-y-4">
          {submissions.map((sub, i) => (
            <Card key={i}>
              <CardContent className="pt-5 pb-4 space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                      <FileText className="w-5 h-5 text-secondary" />
                    </div>
                    <div>
                      <p className="font-medium">{sub.exercise}</p>
                      <p className="text-sm text-muted-foreground">{sub.student} · {sub.submittedAt}</p>
                    </div>
                  </div>
                  <Badge variant="secondary">En attente</Badge>
                </div>

                <div className="bg-muted rounded-lg p-4 space-y-3">
                  <div className="space-y-2">
                    <Label>Note (/20)</Label>
                    <Input type="number" min={0} max={20} placeholder="15" className="w-24" />
                  </div>
                  <div className="space-y-2">
                    <Label>Commentaire</Label>
                    <Textarea placeholder="Votre retour sur le travail..." rows={2} />
                  </div>
                  <Button size="sm">
                    <Send className="w-4 h-4 mr-2" />
                    Envoyer la correction
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
