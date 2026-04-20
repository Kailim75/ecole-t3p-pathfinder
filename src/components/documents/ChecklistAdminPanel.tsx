import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Eye, CheckCircle2, XCircle, AlertTriangle, ClipboardList } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { useAdminChecklist, type AdminChecklistItem } from "@/hooks/useAdminChecklist";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";

export function ChecklistAdminPanel() {
  const { items, loading, getSignedUrl, validateItem, rejectItem } = useAdminChecklist();
  const [rejectTarget, setRejectTarget] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const handleView = async (item: AdminChecklistItem) => {
    if (!item.storage_path) return;
    const url = await getSignedUrl(item.storage_path);
    if (url) window.open(url, "_blank");
  };

  const handleValidate = async (id: string) => {
    setActionLoading(id);
    await validateItem(id);
    setActionLoading(null);
  };

  const handleRejectConfirm = async () => {
    if (!rejectTarget) return;
    setActionLoading(rejectTarget);
    await rejectItem(rejectTarget, rejectReason);
    setActionLoading(null);
    setRejectTarget(null);
    setRejectReason("");
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    );
  }

  const submitted = items.filter((i) => i.status === "submitted");
  const validated = items.filter((i) => i.status === "validated");
  const rejected = items.filter((i) => i.status === "rejected");
  const pending = items.filter((i) => i.status === "pending");

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-3">
          Documents en attente de validation ({submitted.length})
        </h3>
        {submitted.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="w-7 h-7 text-muted-foreground" />}
            title="Aucun document en attente"
            description="Tous les documents soumis ont été traités."
          />
        ) : (
          <div className="space-y-3">
            {submitted.map((item) => (
              <Card key={item.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">
                        {item.requirement?.label ?? "Document"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {item.user_name || item.user_email || "Apprenant"}
                        {item.submitted_at &&
                          ` — ${new Date(item.submitted_at).toLocaleDateString("fr-FR")}`}
                      </p>
                      {item.requirement?.is_blocking && (
                        <Badge variant="secondary" className="text-[10px] mt-1 gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Bloquant
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleView(item)}
                        disabled={!item.storage_path}
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        Voir
                      </Button>
                      <Button
                        size="sm"
                        variant="default"
                        disabled={actionLoading === item.id}
                        onClick={() => handleValidate(item.id)}
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                        Valider
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={actionLoading === item.id}
                        onClick={() => {
                          setRejectTarget(item.id);
                          setRejectReason("");
                        }}
                      >
                        <XCircle className="w-4 h-4 mr-1" />
                        Rejeter
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {validated.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3 text-success">
            Validés ({validated.length})
          </h3>
          <div className="space-y-2">
            {validated.map((item) => (
              <Card key={item.id} className="opacity-75">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">
                        {item.requirement?.label ?? "Document"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.user_name || item.user_email}
                        {item.submitted_at &&
                          ` — ${new Date(item.submitted_at).toLocaleDateString("fr-FR")}`}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="bg-success/10 text-success border-success/20"
                    >
                      Validé
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {rejected.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3 text-destructive">
            Rejetés ({rejected.length})
          </h3>
          <div className="space-y-2">
            {rejected.map((item) => (
              <Card key={item.id} className="opacity-75">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">
                        {item.requirement?.label ?? "Document"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.user_name || item.user_email}
                        {item.rejection_reason && ` — Motif : ${item.rejection_reason}`}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="bg-destructive/10 text-destructive border-destructive/20"
                    >
                      Rejeté
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Reject dialog with mandatory reason */}
      <Dialog
        open={!!rejectTarget}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Motif de rejet</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Saisissez le motif de rejet…"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Annuler</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={!rejectReason.trim() || actionLoading === rejectTarget}
              onClick={handleRejectConfirm}
            >
              Confirmer le rejet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
