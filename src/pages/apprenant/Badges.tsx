import AppLayout from "@/components/AppLayout";
import { useBadges, useStreak } from "@/hooks/useGamification";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Flame } from "lucide-react";

const categoryLabels: Record<string, string> = {
  progression: "📚 Progression",
  performance: "🏆 Performance",
  regularite: "🔥 Régularité",
  special: "⭐ Spécial",
};

const categoryOrder = ["progression", "performance", "regularite", "special"];

export default function BadgesPage() {
  const { badges, loading: badgesLoading } = useBadges();
  const { streak, loading: streakLoading } = useStreak();

  const grouped = categoryOrder.map((cat) => ({
    category: cat,
    label: categoryLabels[cat],
    items: badges.filter((b) => b.category === cat),
  }));

  const earnedCount = badges.filter((b) => b.earned).length;

  if (badgesLoading || streakLoading) {
    return (
      <AppLayout>
        <div className="space-y-6 pb-20 md:pb-0">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Mes badges</h1>
            <p className="text-muted-foreground">
              {earnedCount} / {badges.length} débloqués
            </p>
          </div>
          <Card className="px-4 py-3">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-secondary" />
              <div>
                <p className="text-lg font-bold">{streak.current_streak}j</p>
                <p className="text-xs text-muted-foreground">Streak</p>
              </div>
              <div className="ml-3 border-l pl-3">
                <p className="text-lg font-bold">{streak.best_streak}j</p>
                <p className="text-xs text-muted-foreground">Record</p>
              </div>
            </div>
          </Card>
        </div>

        {grouped.map((group) => (
          <div key={group.category}>
            <h2 className="text-lg font-semibold mb-3">{group.label}</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {group.items.map((badge) => (
                <Card
                  key={badge.key}
                  className={`transition-all ${
                    badge.earned
                      ? "border-primary/30 bg-primary/5"
                      : "opacity-50 grayscale"
                  }`}
                >
                  <CardContent className="pt-4 pb-3 text-center">
                    <div className="text-3xl mb-2">{badge.icon}</div>
                    <p className="font-semibold text-sm">{badge.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {badge.description}
                    </p>
                    {badge.earned && badge.earned_at && (
                      <Badge variant="secondary" className="mt-2 text-[10px]">
                        {new Date(badge.earned_at).toLocaleDateString("fr-FR")}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}
