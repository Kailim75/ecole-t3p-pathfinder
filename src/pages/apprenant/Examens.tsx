import { useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Brain, Clock, Trophy, ArrowRight, BarChart3 } from "lucide-react";

const examensBlancs = [
  { title: "QCM Réglementation T1", questions: 40, duration: 30, lastScore: 72, attempts: 3 },
  { title: "QCM Sécurité routière", questions: 30, duration: 25, lastScore: 58, attempts: 1 },
  { title: "QCM Gestion", questions: 20, duration: 20, lastScore: null, attempts: 0 },
];

export default function ApprenantExamens() {
  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div>
          <h1 className="text-2xl font-bold">Examens blancs</h1>
          <p className="text-muted-foreground">Entraînez-vous avec des QCM chronométrés</p>
        </div>

        <div className="space-y-4">
          {examensBlancs.map((exam, i) => (
            <Card key={i} className="hover:border-primary/50 transition-colors">
              <CardContent className="pt-5 pb-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-medium flex items-center gap-2">
                      <Brain className="w-4 h-4 text-primary" />
                      {exam.title}
                    </h3>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>{exam.questions} questions</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {exam.duration} min
                      </span>
                    </div>
                  </div>
                  <Button size="sm">
                    Commencer <ArrowRight className="w-3 h-3 ml-1" />
                  </Button>
                </div>

                {exam.lastScore !== null && (
                  <div className="mt-3 p-3 bg-muted rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-muted-foreground">Dernier score</span>
                      <div className="flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-warning" />
                        <span className="font-bold">{exam.lastScore}%</span>
                      </div>
                    </div>
                    <Progress value={exam.lastScore} className="h-2" />
                    <p className="text-xs text-muted-foreground mt-2">
                      {exam.attempts} tentative{exam.attempts > 1 ? "s" : ""}
                    </p>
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
