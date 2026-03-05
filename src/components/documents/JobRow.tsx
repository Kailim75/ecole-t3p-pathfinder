import React from "react";
import { supabase } from "@/integrations/supabase/client";
import { DownloadDocButton } from "./DownloadDocButton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, FileText } from "lucide-react";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  queued: { label: "En attente", variant: "secondary" },
  processing: { label: "En cours", variant: "default" },
  generated: { label: "Généré", variant: "outline" },
  failed: { label: "Échec", variant: "destructive" },
};

export function JobRow({ job, onRefresh }: { job: any; onRefresh: () => void }) {
  const [retrying, setRetrying] = React.useState(false);

  const retry = async () => {
    try {
      setRetrying(true);
      await supabase.rpc("retry_failed_document_jobs" as any, {
        p_context_type: job.context_type,
        p_user_id: job.user_id ?? null,
        p_prospect_id: job.prospect_id ?? null,
        p_session_id: job.session_id ?? null,
      });
      onRefresh();
    } finally {
      setRetrying(false);
    }
  };

  const cfg = statusConfig[job.status] ?? { label: job.status, variant: "secondary" as const };

  return (
    <div className="flex items-center justify-between py-3 px-4 border rounded-lg">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="font-medium text-sm truncate">{job.template_name ?? "Document"}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <Badge variant={cfg.variant}>{cfg.label}</Badge>
            {job.error_message && (
              <span className="text-xs text-destructive truncate max-w-[200px]">{job.error_message}</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <DownloadDocButton outputPath={job.output_path} />
        {job.status === "failed" && (
          <Button size="sm" variant="outline" disabled={retrying} onClick={retry}>
            <RefreshCw className={`w-4 h-4 mr-1 ${retrying ? "animate-spin" : ""}`} />
            Réessayer
          </Button>
        )}
      </div>
    </div>
  );
}
