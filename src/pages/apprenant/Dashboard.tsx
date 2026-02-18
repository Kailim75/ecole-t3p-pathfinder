import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { BookOpen, FileText, Brain, Bell, TrendingUp, Clock, CheckCircle } from "lucide-react";
import AppLayout from "@/components/AppLayout";

export default function ApprenantDashboard() {
  // Mock data for V1
  const progressGlobal = 35;
  const niveauExamen = "orange"; // vert, orange, rouge

  const niveauConfig = {
    vert: { label: "Prêt", className: "bg-success text-success-foreground" },
    orange: { label: "En cours", className: "bg-warning text-warning-foreground" },
    rouge: { label: "À renforcer", className: "bg-destructive text-destructive-foreground" },
  };

  const niveau = niveauConfig[niveauExamen as keyof typeof niveauConfig];

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div>
          <h1 className="text-2xl font-bold">Bonjour 👋</h1>
          <p className="text-muted-foreground">Votre progression du jour</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{progressGlobal}%</p>
                  <p className="text-xs text-muted-foreground">Progression</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                  <Brain className="w-5 h-5 text-secondary" />
                </div>
                <div>
                  <Badge className={niveau.className}>{niveau.label}</Badge>
                  <p className="text-xs text-muted-foreground mt-1">Niveau examen</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-info/10 flex items-center justify-center">
                  <Clock className="w-5 h-5 text-info" />
                </div>
                <div>
                  <p className="text-2xl font-bold">45j</p>
                  <p className="text-xs text-muted-foreground">Restants</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold">7/20</p>
                  <p className="text-xs text-muted-foreground">Cours terminés</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Progress Bar */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Progression globale</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={progressGlobal} className="h-3" />
            <p className="text-sm text-muted-foreground mt-2">7 cours complétés sur 20</p>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-4">
          <Card className="cursor-pointer hover:border-primary transition-colors">
            <CardContent className="pt-5 pb-4 flex flex-col items-center text-center gap-2">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-primary" />
              </div>
              <p className="font-medium text-sm">Continuer le cours</p>
              <p className="text-xs text-muted-foreground">Module 3 - Réglementation</p>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:border-secondary transition-colors">
            <CardContent className="pt-5 pb-4 flex flex-col items-center text-center gap-2">
              <div className="w-12 h-12 rounded-xl bg-secondary/10 flex items-center justify-center">
                <Brain className="w-6 h-6 text-secondary" />
              </div>
              <p className="font-medium text-sm">Examen blanc</p>
              <p className="text-xs text-muted-foreground">Dernier score : 68%</p>
            </CardContent>
          </Card>
        </div>

        {/* Exercices à rendre */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Exercices à rendre
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { title: "Calcul de tarif", deadline: "Demain", status: "urgent" },
              { title: "Itinéraire optimisé", deadline: "3 jours", status: "normal" },
            ].map((ex, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <div>
                  <p className="font-medium text-sm">{ex.title}</p>
                  <p className="text-xs text-muted-foreground">Échéance : {ex.deadline}</p>
                </div>
                <Badge variant={ex.status === "urgent" ? "destructive" : "secondary"}>
                  {ex.status === "urgent" ? "Urgent" : "À faire"}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
