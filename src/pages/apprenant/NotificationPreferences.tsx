import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Settings, Mail, Bell, Clock, Save, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

const NOTIFICATION_TYPES = [
  { key: "correction_posted", label: "Correction postée" },
  { key: "exercise_due", label: "Exercice à rendre" },
  { key: "streak_reminder", label: "Rappel de révision" },
  { key: "exam_ready", label: "Résultats d'examen" },
  { key: "new_course_resource", label: "Nouvelle ressource" },
];

interface Preferences {
  email_enabled: boolean;
  inapp_enabled: boolean;
  digest_mode: string;
  quiet_hours_start: number | null;
  quiet_hours_end: number | null;
  types_disabled: string[];
}

const DEFAULT_PREFS: Preferences = {
  email_enabled: true,
  inapp_enabled: true,
  digest_mode: "daily",
  quiet_hours_start: null,
  quiet_hours_end: null,
  types_disabled: [],
};

export default function NotificationPreferences() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFS);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setPrefs({
            email_enabled: data.email_enabled,
            inapp_enabled: data.inapp_enabled,
            digest_mode: data.digest_mode,
            quiet_hours_start: data.quiet_hours_start,
            quiet_hours_end: data.quiet_hours_end,
            types_disabled: (data.types_disabled as string[]) ?? [],
          });
        }
        setLoading(false);
      });
  }, [user]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("notification_preferences")
      .upsert(
        {
          user_id: user.id,
          ...prefs,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Préférences sauvegardées" });
    }
    setSaving(false);
  };

  const toggleType = (key: string) => {
    setPrefs((p) => ({
      ...p,
      types_disabled: p.types_disabled.includes(key)
        ? p.types_disabled.filter((t) => t !== key)
        : [...p.types_disabled, key],
    }));
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-48" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-3">
          <Link to="/apprenant/notifications">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Settings className="w-6 h-6" />
              Préférences de notifications
            </h1>
            <p className="text-muted-foreground text-sm">Gérez comment vous recevez vos notifications</p>
          </div>
        </div>

        {/* Channels */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Canaux de notification</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Bell className="w-5 h-5 text-muted-foreground" />
                <div>
                  <Label className="text-sm font-medium">Notifications in-app</Label>
                  <p className="text-xs text-muted-foreground">Affichées dans la cloche</p>
                </div>
              </div>
              <Switch
                checked={prefs.inapp_enabled}
                onCheckedChange={(v) => setPrefs((p) => ({ ...p, inapp_enabled: v }))}
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-muted-foreground" />
                <div>
                  <Label className="text-sm font-medium">Notifications email</Label>
                  <p className="text-xs text-muted-foreground">Envoyées à votre adresse email</p>
                </div>
              </div>
              <Switch
                checked={prefs.email_enabled}
                onCheckedChange={(v) => setPrefs((p) => ({ ...p, email_enabled: v }))}
              />
            </div>
          </CardContent>
        </Card>

        {/* Digest mode */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Fréquence email</CardTitle>
            <CardDescription>Choisissez la fréquence de réception des emails</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={prefs.digest_mode}
              onValueChange={(v) => setPrefs((p) => ({ ...p, digest_mode: v }))}
              disabled={!prefs.email_enabled}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="instant">Instantané</SelectItem>
                <SelectItem value="daily">Résumé quotidien</SelectItem>
                <SelectItem value="weekly">Résumé hebdomadaire</SelectItem>
                <SelectItem value="off">Désactivé</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Quiet hours */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Heures calmes
            </CardTitle>
            <CardDescription>Pas de notifications email pendant ces heures</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <Select
                value={prefs.quiet_hours_start?.toString() ?? "none"}
                onValueChange={(v) => setPrefs((p) => ({ ...p, quiet_hours_start: v === "none" ? null : parseInt(v) }))}
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Début" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Aucun</SelectItem>
                  {Array.from({ length: 24 }, (_, i) => (
                    <SelectItem key={i} value={i.toString()}>{`${i}:00`}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="text-muted-foreground">à</span>
              <Select
                value={prefs.quiet_hours_end?.toString() ?? "none"}
                onValueChange={(v) => setPrefs((p) => ({ ...p, quiet_hours_end: v === "none" ? null : parseInt(v) }))}
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Fin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Aucun</SelectItem>
                  {Array.from({ length: 24 }, (_, i) => (
                    <SelectItem key={i} value={i.toString()}>{`${i}:00`}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Types */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Types de notifications</CardTitle>
            <CardDescription>Désactivez les types que vous ne souhaitez pas recevoir</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {NOTIFICATION_TYPES.map((nt) => (
              <div key={nt.key} className="flex items-center gap-3">
                <Checkbox
                  id={nt.key}
                  checked={!prefs.types_disabled.includes(nt.key)}
                  onCheckedChange={() => toggleType(nt.key)}
                />
                <Label htmlFor={nt.key} className="text-sm cursor-pointer">{nt.label}</Label>
              </div>
            ))}
          </CardContent>
        </Card>

        <Button onClick={save} disabled={saving} className="w-full">
          <Save className="w-4 h-4 mr-2" />
          {saving ? "Sauvegarde..." : "Sauvegarder les préférences"}
        </Button>
      </div>
    </AppLayout>
  );
}
