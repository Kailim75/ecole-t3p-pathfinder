import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, UserPlus, MoreVertical } from "lucide-react";

const users = [
  { name: "Marie Dupont", email: "marie@email.fr", role: "apprenant", formation: "VTC", active: true, endDate: "01/04/2026" },
  { name: "Ahmed Benali", email: "ahmed@email.fr", role: "apprenant", formation: "Taxi", active: true, endDate: "15/03/2026" },
  { name: "M. Karim", email: "karim@email.fr", role: "formateur", formation: null, active: true, endDate: null },
  { name: "Sophie Martin", email: "sophie@email.fr", role: "apprenant", formation: "VTC", active: false, endDate: "01/01/2026" },
  { name: "Admin T3P", email: "admin@ecolet3p.fr", role: "admin", formation: null, active: true, endDate: null },
];

const roleColors: Record<string, string> = {
  apprenant: "bg-primary text-primary-foreground",
  formateur: "bg-secondary text-secondary-foreground",
  admin: "bg-info text-info-foreground",
};

export default function AdminUtilisateurs() {
  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Utilisateurs</h1>
            <p className="text-muted-foreground">Gérez les comptes et les accès</p>
          </div>
          <Button>
            <UserPlus className="w-4 h-4 mr-2" />
            Ajouter
          </Button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input placeholder="Rechercher..." className="pl-9" />
        </div>

        <div className="space-y-3">
          {users.map((u, i) => (
            <Card key={i}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                      {u.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm">{u.name}</p>
                        {!u.active && <Badge variant="outline" className="text-destructive border-destructive">Expiré</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={roleColors[u.role]}>{u.role}</Badge>
                    {u.endDate && <span className="text-xs text-muted-foreground hidden sm:inline">→ {u.endDate}</span>}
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
