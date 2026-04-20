import { useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Upload, Loader2, CheckCircle2, XCircle, Clock, AlertTriangle } from "lucide-react";
import type { ChecklistItem } from "@/hooks/useChecklistDocuments";

const STATUS_CONFIG: Record<string, { label: string; icon: React.ReactNode; badgeClass: string }> = {
  pending: {
    label: "À fournir",
    icon: <Upload className="w-4 h-4" />,
    badgeClass: "bg-muted text-muted-foreground",
  },
  submitted: {
    label: "En cours de validation",
    icon: <Clock className="w-4 h-4" />,
    badgeClass: "bg-primary/10 text-primary border-primary/20",
  },
  validated: {
    label: "Validé",
    icon: <CheckCircle2 className="w-4 h-4" />,
    badgeClass: "bg-success/10 text-success border-success/20",
  },
  rejected: {
    label: "Rejeté",
    icon: <XCircle className="w-4 h-4" />,
    badgeClass: "bg-destructive/10 text-destructive border-destructive/20",
  },
};

interface Props {
  item: ChecklistItem;
  uploading: boolean;
  onUpload: (id: string, file: File) => void;
}

export function ChecklistUploadCard({ item, uploading, onUpload }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const config = STATUS_CONFIG[item.status] ?? STATUS_CONFIG.pending;
  const canUpload = item.status === "pending" || item.status === "rejected";

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUpload(item.id, file);
      e.target.value = "";
    }
  };

  return (
    <Card
      className="border-l-4"
      style={{
        borderLeftColor:
          item.status === "validated"
            ? "hsl(var(--success))"
            : item.status === "rejected"
              ? "hsl(var(--destructive))"
              : item.status === "submitted"
                ? "hsl(var(--primary))"
                : "hsl(var(--muted-foreground))",
      }}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-medium text-sm">{item.requirement?.label ?? "Document requis"}</p>
              {item.requirement?.is_blocking && (
                <Badge variant="secondary" className="text-[10px] gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Bloquant
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-1.5">
              {config.icon}
              <Badge variant="outline" className={config.badgeClass}>
                {config.label}
              </Badge>
              {item.submitted_at && item.status !== "pending" && (
                <span className="text-[11px] text-muted-foreground">
                  Envoyé le {new Date(item.submitted_at).toLocaleDateString("fr-FR")}
                </span>
              )}
            </div>
            {item.status === "rejected" && item.rejection_reason && (
              <p className="text-xs text-destructive mt-2 bg-destructive/10 p-2 rounded">
                Motif du rejet : {item.rejection_reason}
              </p>
            )}
          </div>

          {canUpload && (
            <div className="shrink-0">
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                onChange={handleFileChange}
              />
              <Button
                size="sm"
                variant={item.status === "rejected" ? "destructive" : "outline"}
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
              >
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                ) : (
                  <Upload className="w-4 h-4 mr-1" />
                )}
                {item.status === "rejected" ? "Renvoyer" : "Envoyer"}
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
