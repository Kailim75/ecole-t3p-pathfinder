import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Users, TrendingUp, Award, BarChart3, Activity } from "lucide-react";

export default function AdminDashboard() {
  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Direction</h1>
          <p className="text-muted-foreground">Vue globale de l'école</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">48</p>
                  <p className="text-xs text-muted-foreground">Apprenants actifs</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                  <Award className="w-5 h-5 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold">82%</p>
                  <p className="text-xs text-muted-foreground">Taux réussite estimé</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-secondary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">73%</p>
                  <p className="text-xs text-muted-foreground">Taux engagement</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-info/10 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5 text-info" />
                </div>
                <div>
                  <p className="text-2xl font-bold">3</p>
                  <p className="text-xs text-muted-foreground">Promotions actives</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Promotions */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Promotions actives</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { name: "VTC - Janvier 2026", students: 18, progress: 65, rate: 85 },
              { name: "Taxi - Février 2026", students: 22, progress: 30, rate: 78 },
              { name: "VMDTR - Mars 2026", students: 8, progress: 10, rate: null },
            ].map((promo, i) => (
              <div key={i} className="p-4 bg-muted rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{promo.name}</p>
                    <p className="text-xs text-muted-foreground">{promo.students} apprenants</p>
                  </div>
                  {promo.rate && (
                    <Badge className="bg-success text-success-foreground">
                      {promo.rate}% réussite
                    </Badge>
                  )}
                </div>
                <div>
                  <div className="flex justify-between text-xs text-muted-foreground mb-1">
                    <span>Progression moyenne</span>
                    <span>{promo.progress}%</span>
                  </div>
                  <Progress value={promo.progress} className="h-2" />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Performance formateurs */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Performance formateurs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              { name: "M. Karim", students: 22, avgGrade: 14.5, corrections: 45 },
              { name: "Mme Dubois", students: 18, avgGrade: 13.8, corrections: 38 },
              { name: "M. Laurent", students: 8, avgGrade: 15.2, corrections: 12 },
            ].map((f, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                    {f.name[0]}{f.name.split(" ")[1]?.[0]}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{f.name}</p>
                    <p className="text-xs text-muted-foreground">{f.students} élèves · {f.corrections} corrections</p>
                  </div>
                </div>
                <span className="text-sm font-bold">{f.avgGrade}/20</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
