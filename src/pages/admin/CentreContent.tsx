import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, Upload, Package, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";

interface ContentPack {
  id: string;
  name: string;
  description: string | null;
  scope: string;
}

const ENTITY_TYPES = [
  { key: "qcm_questions", label: "Questions QCM", table: "qcm_questions" },
  { key: "revision_sheets", label: "Fiches de révision", table: "revision_sheets" },
  { key: "flashcards", label: "Flashcards", table: "flashcards" },
  { key: "document_templates", label: "Templates documents", table: "document_templates" },
  { key: "evaluation_forms", label: "Formulaires d'évaluation", table: "evaluation_forms" },
];

export default function CentreContent() {
  const { orgId } = useAuth();
  const [packs, setPacks] = useState<ContentPack[]>([]);
  const [loading, setLoading] = useState(true);
  const [forking, setForking] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("content_packs")
        .select("id, name, description, scope")
        .or(`scope.eq.global,org_id.eq.${orgId}`)
        .order("created_at");
      if (data) setPacks(data as ContentPack[]);
      setLoading(false);
    };
    fetch();
  }, [orgId]);

  const forkPack = async (packId: string) => {
    if (!orgId) return;
    setForking(packId);
    try {
      // Get pack items
      const { data: items } = await supabase
        .from("content_pack_items")
        .select("entity_type, entity_id, metadata")
        .eq("pack_id", packId);

      if (!items || items.length === 0) {
        toast({ title: "Pack vide", description: "Aucun contenu à copier", variant: "destructive" });
        setForking(null);
        return;
      }

      let copied = 0;

      for (const entityType of ENTITY_TYPES) {
        const entityIds = items.filter(i => i.entity_type === entityType.key).map(i => i.entity_id);
        if (entityIds.length === 0) continue;

        // Fetch source entities
        const { data: sources } = await supabase
          .from(entityType.table as any)
          .select("*")
          .in("id", entityIds);

        if (!sources || sources.length === 0) continue;

        // Clone with new org_id (remove id to get new UUIDs)
        for (const src of sources) {
          const srcObj = src as Record<string, any>;
          const clone: Record<string, any> = { ...srcObj };
          delete clone.id;
          delete clone.created_at;
          delete clone.updated_at;
          if ("org_id" in clone) clone.org_id = orgId;

          await supabase.from(entityType.table as any).insert(clone);
          copied++;
        }
      }

      // Log event
      await supabase.from("app_events").insert({
        org_id: orgId,
        type: "pack_forked",
        level: "info",
        message: `Pack appliqué : ${copied} éléments copiés`,
        metadata: { pack_id: packId, items_copied: copied },
      });

      toast({ title: "Pack appliqué", description: `${copied} éléments copiés dans votre centre` });
    } catch (err: any) {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    }
    setForking(null);
  };

  const exportContent = async () => {
    if (!orgId) return;
    setExporting(true);
    try {
      const exportData: Record<string, any[]> = {};

      for (const et of ENTITY_TYPES) {
        let query = supabase.from(et.table as any).select("*");
        // For tables with org_id, filter
        if (["document_templates", "evaluation_forms"].includes(et.table)) {
          query = query.eq("org_id", orgId);
        }
        const { data } = await query;
        if (data && data.length > 0) exportData[et.key] = data;
      }

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `content-pack-export-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);

      toast({ title: "Export réussi" });
    } catch (err: any) {
      toast({ title: "Erreur d'export", description: err.message, variant: "destructive" });
    }
    setExporting(false);
  };

  const importContent = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !orgId) return;
    setImporting(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      let imported = 0;

      for (const et of ENTITY_TYPES) {
        const items = data[et.key];
        if (!Array.isArray(items) || items.length === 0) continue;

        for (const item of items) {
          const clone: Record<string, any> = { ...(item as Record<string, any>) };
          delete clone.id;
          delete clone.created_at;
          delete clone.updated_at;
          if ("org_id" in clone) clone.org_id = orgId;

          await supabase.from(et.table as any).insert(clone);
          imported++;
        }
      }

      await supabase.from("app_events").insert({
        org_id: orgId,
        type: "pack_imported",
        level: "info",
        message: `Import JSON : ${imported} éléments importés`,
      });

      toast({ title: "Import réussi", description: `${imported} éléments importés` });
    } catch (err: any) {
      toast({ title: "Erreur d'import", description: err.message, variant: "destructive" });
    }
    setImporting(false);
    e.target.value = "";
  };

  if (loading) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>;

  return (
    <div className="space-y-6">
      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={exportContent} disabled={exporting}>
          <Download className="w-4 h-4 mr-2" />{exporting ? "Export..." : "Exporter contenu (JSON)"}
        </Button>
        <Button variant="outline" asChild disabled={importing}>
          <label className="cursor-pointer">
            <Upload className="w-4 h-4 mr-2" />{importing ? "Import..." : "Importer pack (JSON)"}
            <Input type="file" accept=".json" onChange={importContent} className="hidden" />
          </label>
        </Button>
      </div>

      {/* Available Packs */}
      <div>
        <h3 className="text-lg font-semibold mb-3">Packs disponibles</h3>
        {packs.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">
            <Package className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p>Aucun pack disponible</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {packs.map(pack => (
              <Card key={pack.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Package className="w-4 h-4" />{pack.name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-3">{pack.description || "Aucune description"}</p>
                  <Button
                    size="sm"
                    onClick={() => forkPack(pack.id)}
                    disabled={forking === pack.id}
                  >
                    {forking === pack.id ? (
                      <><Loader2 className="w-4 h-4 mr-1 animate-spin" />Application...</>
                    ) : (
                      <>Appliquer ce pack</>
                    )}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
