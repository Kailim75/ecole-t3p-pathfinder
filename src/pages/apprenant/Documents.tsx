import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { FileText, Eye, Download, CheckCircle } from "lucide-react";
import { DocumentJobsPanel } from "@/components/documents/DocumentJobsPanel";

const statusLabels: Record<string, string> = {
  draft: "Brouillon", generated: "Généré", sent: "Envoyé", viewed: "Consulté", signed: "Signé", archived: "Archivé",
};

const statusColors: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  generated: "bg-info/10 text-info border-info/20",
  sent: "bg-primary/10 text-primary border-primary/20",
  viewed: "bg-success/10 text-success border-success/20",
  signed: "bg-success/10 text-success border-success/20",
  archived: "bg-muted text-muted-foreground",
};

export default function ApprenantDocuments() {
  const { user } = useAuth();
  const [docs, setDocs] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [checklist, setChecklist] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const [{ data: d }, { data: t }, { data: c }] = await Promise.all([
        supabase.from("documents").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("document_templates").select("id, title, key"),
        supabase.from("learner_doc_checklist")
          .select(`
            id, status, rejection_reason,
            requirement:formation_doc_requirements(label, is_blocking)
          `)
      ]);
      setDocs((d as any[]) ?? []);
      setTemplates((t as any[]) ?? []);
      setChecklist((c as any[]) ?? []);
      setLoading(false);
    };
    fetch();
  }, [user]);

  const templateMap = new Map(templates.map(t => [t.id, t]));

  const openDocument = async (doc: any) => {
    if (!doc.storage_path) return;
    const { data } = await supabase.storage.from("generated-docs").createSignedUrl(doc.storage_path, 600);
    if (!data?.signedUrl) { toast({ title: "Erreur d'accès au document", variant: "destructive" }); return; }

    // Mark as viewed + audit log
    if (doc.status === "sent" || doc.status === "generated") {
      await supabase.from("documents").update({ status: "viewed", viewed_at: new Date().toISOString() }).eq("id", doc.id);
      await supabase.from("document_audit_log").insert({
        document_id: doc.id,
        actor_id: user!.id,
        action: "DOC_VIEWED",
        metadata: { viewed_from: "apprenant_page" },
      } as any);
    }

    window.open(data.signedUrl, "_blank");
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-4 pb-20 md:pb-0">
          <Skeleton className="h-8 w-48" />
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20" />)}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div>
          <h1 className="text-2xl font-bold">Mes documents</h1>
          <p className="text-muted-foreground">Documents de formation et pièces à fournir</p>
        </div>

        {checklist.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Pièces à fournir</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {checklist.map((item) => (
                <Card key={item.id} className="border-l-4" style={{ borderLeftColor: item.status === 'validated' ? 'hsl(var(--success))' : item.status === 'rejected' ? 'hsl(var(--destructive))' : 'hsl(var(--muted-foreground))' }}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium text-sm">{item.requirement?.label || 'Document requis'}</p>
                        <Badge variant="outline" className="mt-1">
                          {item.status === 'validated' ? 'Validé' : item.status === 'submitted' ? 'En cours de validation' : item.status === 'rejected' ? 'Rejeté' : 'À fournir'}
                        </Badge>
                      </div>
                      {item.requirement?.is_blocking && (
                        <Badge variant="secondary" className="text-[10px]">Bloquant</Badge>
                      )}
                    </div>
                    {item.rejection_reason && (
                      <p className="text-xs text-destructive mt-2 bg-destructive/10 p-2 rounded">
                        Motif : {item.rejection_reason}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        <h2 className="text-lg font-semibold pt-4">Documents générés</h2>

        {docs.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-7 h-7 text-muted-foreground" />}
            title="Aucun document disponible"
            description="Vos conventions, attestations et autres documents de formation apparaîtront ici dès qu'ils seront générés par votre centre."
          />
        ) : (
          <div className="space-y-3">
            {docs.map(doc => {
              const tpl = templateMap.get(doc.template_id);
              return (
                <Card key={doc.id}>
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <FileText className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{tpl?.title ?? "Document"}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <Badge variant="outline" className={statusColors[doc.status] ?? ""}>
                              {statusLabels[doc.status] ?? doc.status}
                            </Badge>
                            {doc.generated_at && (
                              <span className="text-xs text-muted-foreground">
                                {new Date(doc.generated_at).toLocaleDateString("fr-FR")}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {doc.status === "signed" && <CheckCircle className="w-5 h-5 text-success mr-1" />}
                        <Button size="sm" variant="outline" onClick={() => openDocument(doc)}>
                          <Eye className="w-4 h-4 mr-1" />Ouvrir
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {user && (
          <DocumentJobsPanel
            title="Documents générés par le centre"
            contextType="apprenant"
            userId={user.id}
          />
        )}
      </div>
    </AppLayout>
  );
}
