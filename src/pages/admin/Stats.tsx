import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BarChart3, TrendingUp, Users, Award } from "lucide-react";

export default function AdminStats() {
  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Statistiques</h1>
          <p className="text-muted-foreground">Indicateurs clés de performance</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Award className="w-4 h-4 text-success" />
                Taux de réussite par formation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { name: "VTC", rate: 85 },
                { name: "Taxi", rate: 78 },
                { name: "VMDTR", rate: 92 },
              ].map((f, i) => (
                <div key={i}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium">{f.name}</span>
                    <span className="text-muted-foreground">{f.rate}%</span>
                  </div>
                  <Progress value={f.rate} className="h-2" />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-secondary" />
                Engagement par mois
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { month: "Décembre", rate: 68 },
                { month: "Janvier", rate: 73 },
                { month: "Février", rate: 81 },
              ].map((m, i) => (
                <div key={i}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium">{m.month}</span>
                    <span className="text-muted-foreground">{m.rate}%</span>
                  </div>
                  <Progress value={m.rate} className="h-2" />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="md:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                Répartition des apprenants
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "VTC", count: 18, total: 48 },
                  { label: "Taxi", count: 22, total: 48 },
                  { label: "VMDTR", count: 8, total: 48 },
                ].map((f, i) => (
                  <div key={i} className="text-center p-4 bg-muted rounded-lg">
                    <p className="text-2xl font-bold">{f.count}</p>
                    <p className="text-sm text-muted-foreground">{f.label}</p>
                    <p className="text-xs text-muted-foreground">{Math.round((f.count / f.total) * 100)}%</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
