import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle } from "lucide-react";
import { DEFAULT_VARIABLES } from "@/lib/document-generation";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  missingFields: string[];
  onForceGenerate: () => void;
  isAdmin?: boolean;
}

export default function MissingFieldsModal({ open, onOpenChange, missingFields, onForceGenerate, isAdmin }: Props) {
  const labelMap = new Map(DEFAULT_VARIABLES.map(v => [v.name, v.label]));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-warning" />
            Champs manquants
          </DialogTitle>
          <DialogDescription>
            Les données suivantes sont requises pour générer ce document :
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2 py-2">
          {missingFields.map(f => (
            <Badge key={f} variant="outline" className="bg-warning/10 text-warning border-warning/20">
              {labelMap.get(f) ?? f}
            </Badge>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Complétez les informations du profil ou de la cohorte avant de relancer la génération.
        </p>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Fermer</Button>
          {isAdmin && (
            <Button variant="destructive" onClick={() => { onForceGenerate(); onOpenChange(false); }}>
              Générer quand même
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
