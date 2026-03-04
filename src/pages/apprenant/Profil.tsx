import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { User, Mail, Phone, Calendar, GraduationCap } from "lucide-react";

export default function ApprenantProfil() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [cohortName, setCohortName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data: prof } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();
      setProfile(prof);

      // Get cohort
      const { data: membership } = await supabase
        .from("cohort_members")
        .select("cohort_id")
        .eq("user_id", user.id)
        .eq("role_in_cohort", "learner")
        .limit(1);

      if (membership && membership.length > 0) {
        const { data: cohort } = await supabase
          .from("cohorts")
          .select("name")
          .eq("id", membership[0].cohort_id)
          .single();
        setCohortName(cohort?.name ?? null);
      }

      setLoading(false);
    };
    fetch();
  }, [user]);

  if (loading) {
    return <AppLayout><div className="space-y-6 pb-20 md:pb-0 max-w-lg"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div></AppLayout>;
  }

  const formationLabels: Record<string, string> = { taxi: "Taxi", vtc: "VTC", vmdtr: "VMDTR" };

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0 max-w-lg">
        <div>
          <h1 className="text-2xl font-bold">Mon profil</h1>
          <p className="text-muted-foreground">Vos informations personnelles</p>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <User className="w-8 h-8 text-primary" />
              </div>
              <div>
                <h2 className="font-bold text-lg">{profile?.first_name} {profile?.last_name}</h2>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                <Mail className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="text-sm font-medium">{user?.email}</p>
                </div>
              </div>
              {profile?.phone && (
                <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <Phone className="w-4 h-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Téléphone</p>
                    <p className="text-sm font-medium">{profile.phone}</p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                <GraduationCap className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Formation</p>
                  <p className="text-sm font-medium">
                    {profile?.formation_type ? formationLabels[profile.formation_type] ?? profile.formation_type : "Non définie"}
                    {cohortName && ` · ${cohortName}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Période de formation</p>
                  <p className="text-sm font-medium">
                    {profile?.start_date && profile?.end_date
                      ? `${profile.start_date} → ${profile.end_date}`
                      : "Non définie"}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
