import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, Plus, MoreVertical } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const courses = [
  { title: "Introduction au métier", module: "Réglementation", formation: "vtc", order: 1 },
  { title: "Le cadre juridique", module: "Réglementation", formation: "vtc", order: 2 },
  { title: "Conduite préventive", module: "Sécurité", formation: "taxi", order: 1 },
  { title: "Statut juridique", module: "Gestion", formation: "vmdtr", order: 1 },
  { title: "Fiscalité du transporteur", module: "Gestion", formation: "taxi", order: 2 },
];

const formationColors: Record<string, string> = {
  vtc: "bg-primary text-primary-foreground",
  taxi: "bg-secondary text-secondary-foreground",
  vmdtr: "bg-info text-info-foreground",
};

export default function AdminCours() {
  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Gestion des cours</h1>
            <p className="text-muted-foreground">{courses.length} cours configurés</p>
          </div>
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Ajouter un cours
          </Button>
        </div>

        <div className="space-y-3">
          {courses.map((c, i) => (
            <Card key={i}>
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
                  <div className="flex items-center gap-2">
                    <Badge className={formationColors[c.formation]}>
                      {c.formation.toUpperCase()}
                    </Badge>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreVertical className="w-4 h-4" />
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
