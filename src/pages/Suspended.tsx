import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldX, LogOut } from "lucide-react";

interface SuspendedPageProps {
  reason?: string;
  suspensionReason?: string;
  gracePeriodEnd?: string | null;
}

export default function SuspendedPage({ reason, suspensionReason, gracePeriodEnd }: SuspendedPageProps) {
  const { signOut } = useAuth();

  const isOrgSuspended = reason === "org_suspended" || reason === "org_past_due_expired";
  const isMemberSuspended = reason === "member_suspended";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="max-w-md w-full">
        <CardContent className="pt-8 pb-8 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
            <ShieldX className="w-8 h-8 text-destructive" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold">Accès suspendu</h1>
            <p className="text-muted-foreground">
              {isOrgSuspended
                ? "L'accès à votre centre de formation a été suspendu."
                : isMemberSuspended
                ? "Votre compte a été suspendu par l'administrateur."
                : "Votre accès est actuellement indisponible."}
            </p>
          </div>

          {suspensionReason && (
            <div className="bg-muted rounded-lg p-3 text-sm text-muted-foreground">
              <span className="font-medium">Raison :</span> {suspensionReason}
            </div>
          )}

          {gracePeriodEnd && (
            <div className="bg-warning/10 border border-warning/20 rounded-lg p-3 text-sm">
              <span className="font-medium">Date limite :</span>{" "}
              {new Date(gracePeriodEnd).toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </div>
          )}

          <p className="text-sm text-muted-foreground">
            Contactez le support ou l'administrateur de votre centre pour plus d'informations.
          </p>

          <Button onClick={signOut} variant="outline" className="w-full">
            <LogOut className="w-4 h-4 mr-2" />
            Se déconnecter
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
