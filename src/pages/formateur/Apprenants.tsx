import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Users, Search, Eye } from "lucide-react";

const apprenants = [
  { name: "Marie Dupont", email: "marie@email.fr", progress: 78, niveau: "vert", formation: "VTC", lastSeen: "Aujourd'hui" },
  { name: "Ahmed Benali", email: "ahmed@email.fr", progress: 52, niveau: "orange", formation: "Taxi", lastSeen: "Hier" },
  { name: "Sophie Martin", email: "sophie@email.fr", progress: 25, niveau: "rouge", formation: "VTC", lastSeen: "5 jours" },
  { name: "Lucas Bernard", email: "lucas@email.fr", progress: 64, niveau: "orange", formation: "VMDTR", lastSeen: "Aujourd'hui" },
  { name: "Emma Leroy", email: "emma@email.fr", progress: 91, niveau: "vert", formation: "Taxi", lastSeen: "Aujourd'hui" },
];

export default function FormateurApprenants() {
  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Apprenants</h1>
            <p className="text-muted-foreground">{apprenants.length} élèves actifs</p>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input placeholder="Rechercher un apprenant..." className="pl-9" />
        </div>

        <div className="space-y-3">
          {apprenants.map((a, i) => (
            <Card key={i}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                      {a.name.split(" ").map(n => n[0]).join("")}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{a.name}</p>
                      <p className="text-xs text-muted-foreground">{a.formation} · Dernière connexion : {a.lastSeen}</p>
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
