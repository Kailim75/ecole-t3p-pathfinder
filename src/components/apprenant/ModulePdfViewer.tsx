import { Button } from "@/components/ui/button";
import { Download, ExternalLink, Eye, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Props {
  pdfUrl: string | null;
  pdfLoading: boolean;
  pdfError: string | null;
  watermarkText: string;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onDownload: () => void;
  onRetry: () => Promise<boolean>;
}

export default function ModulePdfViewer({
  pdfUrl, pdfLoading, pdfError, watermarkText,
  fullscreen, onToggleFullscreen, onDownload, onRetry,
}: Props) {
  return (
    <div className={cn(
      "rounded-2xl overflow-hidden border border-border/50 bg-card shadow-lg",
      fullscreen && "fixed inset-0 z-50 rounded-none"
    )}>
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-3 bg-muted/30 border-b border-border/50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center">
            <FileText className="w-4 h-4 text-destructive" />
          </div>
          <div>
            <p className="text-sm font-semibold">Support de cours</p>
            <p className="text-[11px] text-muted-foreground">PDF interactif</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={onDownload}>
            <Download className="w-3.5 h-3.5" /> Télécharger
          </Button>
          <Button variant={fullscreen ? "default" : "outline"} size="sm" className="gap-1.5 text-xs" onClick={onToggleFullscreen}>
            <Eye className="w-3.5 h-3.5" />
            {fullscreen ? "Quitter" : "Plein écran"}
          </Button>
          {pdfUrl && (
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => window.open(pdfUrl, "_blank")}>
              <ExternalLink className="w-3.5 h-3.5" /> Ouvrir
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      {pdfLoading ? (
        <div className="flex items-center justify-center h-[70vh] bg-muted/10">
          <div className="text-center">
            <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">Chargement du cours...</p>
          </div>
        </div>
      ) : pdfUrl ? (
        <div className="relative">
          {pdfUrl.startsWith("blob:") || pdfUrl.startsWith("data:") ? (
            <embed
              src={pdfUrl}
              type="application/pdf"
              className={cn("w-full border-0", fullscreen ? "h-[calc(100vh-60px)]" : "h-[70vh]")}
            />
          ) : (
            <iframe
              src={`https://mozilla.github.io/pdf.js/web/viewer.html?file=${encodeURIComponent(pdfUrl)}`}
              className={cn("w-full border-0", fullscreen ? "h-[calc(100vh-60px)]" : "h-[70vh]")}
              title="Cours PDF"
            />
          )}
          {watermarkText && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
              <div className="rotate-[-30deg] opacity-[0.06] text-foreground font-bold text-xl whitespace-nowrap select-none" style={{ lineHeight: "4rem" }}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="my-10">{watermarkText}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
            <FileText className="w-8 h-8 text-muted-foreground" />
          </div>
          <p className="text-sm text-muted-foreground mb-3">{pdfError ?? "Impossible de charger le PDF"}</p>
          <Button variant="outline" size="sm" onClick={async () => {
            const ok = await onRetry();
            if (!ok) toast.error("Erreur de chargement");
          }}>
            Réessayer
          </Button>
        </div>
      )}
    </div>
  );
}
