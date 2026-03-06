import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { ShieldCheck, ShieldX, AlertTriangle } from "lucide-react";

export default function CentreBilling() {
  const { orgId } = useAuth();
  const [billingStatus, setBillingStatus] = useState("active");
  const [gracePeriodEnd, setGracePeriodEnd] = useState<string | null>(null);
  const [suspensionReason, setSuspensionReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [graceDays, setGraceDays] = useState(7);
  const [acting, setActing] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    supabase
      .from("organizations")
      .select("billing_status, grace_period_end, suspension_reason")
      .eq("id", orgId)
      .single()
      .then(({ data }) => {
        if (data) {
          setBillingStatus(data.billing_status || "active");
          setGracePeriodEnd(data.grace_period_end);
          setSuspensionReason(data.suspension_reason);
        }
        setLoading(false);
      });
  }, [orgId]);

  const handleSuspend = async (withGrace: boolean) => {
    if (!orgId) return;
    setActing(true);
    const { error } = await supabase.rpc("suspend_organization", {
      p_org_id: orgId,
      p_reason: reason || "manual",
      p_note: note || null,
      p_grace_days: withGrace ? graceDays : 0,
    });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: withGrace ? "Centre mis en retard de paiement" : "Centre suspendu" });
      setBillingStatus(withGrace ? "past_due" : "suspended");
    }
    setActing(false);
  };

  const handleReactivate = async () => {
    if (!orgId) return;
    setActing(true);
    const { error } = await supabase.rpc("reactivate_organization", {
      p_org_id: orgId,
      p_note: note || null,
    });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Centre réactivé" });
      setBillingStatus("active");
      setGracePeriodEnd(null);
      setSuspensionReason(null);
    }
    setActing(false);
  };

  if (loading) return null;

  const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive"; icon: React.ReactNode }> = {
    active: { label: "Actif", variant: "default", icon: <ShieldCheck className="w-4 h-4" /> },
    past_due: { label: "En retard", variant: "secondary", icon: <AlertTriangle className="w-4 h-4" /> },
    suspended: { label: "Suspendu", variant: "destructive", icon: <ShieldX className="w-4 h-4" /> },
  };

  const current = statusConfig[billingStatus] || statusConfig.active;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          {current.icon} Accès & Facturation
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium">Statut actuel :</span>
          <Badge variant={current.variant}>{current.label}</Badge>
        </div>

        {gracePeriodEnd && billingStatus === "past_due" && (
          <div className="bg-muted rounded-lg p-3 text-sm">
            <span className="font-medium">Fin de grâce :</span>{" "}
            {new Date(gracePeriodEnd).toLocaleDateString("fr-FR")}
          </div>
        )}

        {suspensionReason && billingStatus !== "active" && (
          <div className="bg-muted rounded-lg p-3 text-sm">
            <span className="font-medium">Raison :</span> {suspensionReason}
          </div>
        )}

        <div className="border-t pt-4 space-y-3">
          <div>
            <Label>Raison</Label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Non-paiement, fin d'abonnement..." />
          </div>
          <div>
            <Label>Note interne</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note optionnelle..." />
          </div>

          {billingStatus === "active" && (
            <div className="flex gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Label className="whitespace-nowrap">Jours de grâce :</Label>
                <Input
                  type="number"
                  min={1}
                  max={90}
                  value={graceDays}
                  onChange={(e) => setGraceDays(Number(e.target.value))}
                  className="w-20"
                />
              </div>
              <Button variant="secondary" disabled={acting} onClick={() => handleSuspend(true)}>
                Mettre en retard
              </Button>
              <Button variant="destructive" disabled={acting} onClick={() => handleSuspend(false)}>
                Suspendre maintenant
              </Button>
            </div>
          )}

          {billingStatus === "past_due" && (
            <div className="flex gap-2">
              <Button variant="destructive" disabled={acting} onClick={() => handleSuspend(false)}>
                Suspendre maintenant
              </Button>
              <Button disabled={acting} onClick={handleReactivate}>
                Réactiver
              </Button>
            </div>
          )}

          {billingStatus === "suspended" && (
            <Button disabled={acting} onClick={handleReactivate}>
              Réactiver le centre
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
