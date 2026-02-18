import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, CheckCircle, PlayCircle, FileDown } from "lucide-react";

const modules = [
  {
    name: "Réglementation générale",
    courses: [
      { title: "Introduction au métier", completed: true },
      { title: "Le cadre juridique", completed: true },
      { title: "Les obligations du conducteur", completed: false },
    ],
  },
  {
    name: "Sécurité routière",
    courses: [
      { title: "Conduite préventive", completed: false },
      { title: "Gestion des risques", completed: false },
    ],
  },
  {
    name: "Gestion & Comptabilité",
    courses: [
      { title: "Statut juridique", completed: false },
      { title: "Fiscalité du transporteur", completed: false },
      { title: "Facturation et tarification", completed: false },
    ],
  },
];

export default function ApprenantCours() {
  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div>
          <h1 className="text-2xl font-bold">Mes cours</h1>
          <p className="text-muted-foreground">Organisés par modules</p>
        </div>

        {modules.map((mod, mi) => (
          <Card key={mi}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-primary" />
                {mod.name}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {mod.courses.map((course, ci) => (
                <div
                  key={ci}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted hover:bg-accent transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    {course.completed ? (
                      <CheckCircle className="w-5 h-5 text-success" />
                    ) : (
                      <PlayCircle className="w-5 h-5 text-muted-foreground" />
                    )}
                    <span className="text-sm font-medium">{course.title}</span>
                  </div>
                  <Badge variant={course.completed ? "default" : "outline"}>
                    {course.completed ? "Terminé" : "À voir"}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </AppLayout>
  );
}
