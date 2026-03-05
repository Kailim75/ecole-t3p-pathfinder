import React from "react";
import { getDownloadUrl } from "@/lib/document-download";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

export function DownloadDocButton({ outputPath }: { outputPath?: string | null }) {
  const [loading, setLoading] = React.useState(false);

  if (!outputPath) return null;

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={loading}
      onClick={async () => {
        try {
          setLoading(true);
          const url = await getDownloadUrl(outputPath);
          window.open(url, "_blank", "noopener,noreferrer");
        } finally {
          setLoading(false);
        }
      }}
    >
      <Download className="w-4 h-4 mr-1" />
      {loading ? "Ouverture..." : "Télécharger"}
    </Button>
  );
}
