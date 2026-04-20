import React from "react";
import { useDocumentJobs } from "@/hooks/useDocumentJobs";
import { DownloadDocButton } from "@/components/documents/DownloadDocButton";
import { JobRow } from "@/components/documents/JobRow";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { RefreshCw, AlertTriangle } from "lucide-react";

const filterOptions = [
  { key: "all" as const, label: "Tous" },
  { key: "pending" as const, label: "En attente" },
  { key: "failed" as const, label: "Échecs" },
  { key: "generated" as const, label: "Générés" },
];

export function DocumentJobsPanel(props: {
  title?: string;
  contextType: "prospect" | "apprenant" | "session" | "org";
  userId?: string | null;
  prospectId?: string | null;
  sessionId?: string | null;
}) {
  const { filtered, loading, filter, setFilter, failedCount, retryAllFailed, refresh } = useDocumentJobs(props);
  const [retrying, setRetrying] = React.useState(false);

  const handleRetryAll = async () => {
    try {
      setRetrying(true);
      await retryAllFailed();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">{props.title ?? "Documents générés"}</CardTitle>
            <CardDescription>Historique des générations (jobs)</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={refresh} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} />
              Rafraîchir
            </Button>
            {failedCount > 0 && (
              <Button size="sm" variant="destructive" onClick={handleRetryAll} disabled={retrying}>
                <AlertTriangle className="w-4 h-4 mr-1" />
                Relancer les échecs ({failedCount})
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2 flex-wrap">
          {filterOptions.map((f) => (
            <Badge
              key={f.key}
              variant={filter === f.key ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </Badge>
          ))}
        </div>

        <div className="space-y-2">
          {loading ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Chargement…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Aucun document.</p>
          ) : (
            filtered.map((job) => (
              <JobRow key={job.id} job={job} onRefresh={refresh} />
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
