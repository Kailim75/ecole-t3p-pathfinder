import { useState, useCallback, useEffect, useRef } from "react";
import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  Upload, FileText, Brain, GraduationCap, CheckCircle2,
  AlertTriangle, X, Loader2, Sparkles, RefreshCw,
} from "lucide-react";

interface FileClassification {
  file_temp_id: string;
  file: File;
  kind: "course_pdf" | "qcm" | "exam" | "unknown";
  module_code: string | null;
  formation_code: string | null;
  title: string;
  confidence: number;
  warnings: string[];
  suggested_actions: { replace_existing: boolean; publish: boolean };
  // User overrides
  selected_module_id: string | null;
  publish: boolean;
  status: "pending" | "uploading" | "done" | "error";
  error_message?: string;
}

interface ModuleOption {
  id: string;
  code: string;
  title: string;
}

export default function AdminImport() {
  const { user, orgId } = useAuth();
  const [modules, setModules] = useState<ModuleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [files, setFiles] = useState<FileClassification[]>([]);
  const [classifying, setClassifying] = useState(false);
  const [importing, setImporting] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);
  const [dragOver, setDragOver] = useState(false);

  // Load modules
  useEffect(() => {
    if (!orgId) return;
    (async () => {
      const { data } = await supabase
        .from("modules")
        .select("id, code, title")
        .eq("org_id", orgId)
        .order("order_index");
      setModules(data ?? []);
      setLoading(false);
    })();
  }, [orgId]);

  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const newFiles: FileClassification[] = Array.from(fileList).map((f) => ({
        file_temp_id: crypto.randomUUID(),
        file: f,
        kind: "course_pdf",
        module_code: null,
        formation_code: null,
        title: f.name.replace(/\.[^.]+$/, ""),
        confidence: 0,
        warnings: [],
        suggested_actions: { replace_existing: true, publish: true },
        selected_module_id: null,
        publish: true,
        status: "pending",
      }));

      setFiles((prev) => [...prev, ...newFiles]);

      // Call AI classification
      setClassifying(true);
      try {
        const { data, error } = await supabase.functions.invoke("ai-ingest-analyze", {
          body: {
            files: newFiles.map((f) => ({
              file_temp_id: f.file_temp_id,
              filename: f.file.name,
              mime: f.file.type,
              size: f.file.size,
            })),
            modules_list: modules.map((m) => ({ code: m.code, title: m.title })),
          },
        });

        if (error) throw error;

        const classifications = data?.classifications ?? [];

        setFiles((prev) =>
          prev.map((f) => {
            const cls = classifications.find(
              (c: any) => c.file_temp_id === f.file_temp_id
            );
            if (!cls) return f;

            // Auto-match module_code to module_id
            const matchedModule = cls.module_code
              ? modules.find((m) => m.code === cls.module_code)
              : null;

            return {
              ...f,
              kind: cls.kind,
              module_code: cls.module_code,
              formation_code: cls.formation_code,
              title: cls.title,
              confidence: cls.confidence,
              warnings: cls.warnings,
              suggested_actions: cls.suggested_actions,
              selected_module_id: matchedModule?.id ?? null,
              publish: cls.suggested_actions?.publish ?? true,
            };
          })
        );
      } catch (err: any) {
        console.error("Classification error:", err);
        toast({
          title: "Erreur de classification",
          description: err.message,
          variant: "destructive",
        });
      }
      setClassifying(false);
    },
    [modules]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (e.dataTransfer.files.length > 0) {
        handleFiles(e.dataTransfer.files);
      }
    },
    [handleFiles]
  );

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const onDragLeave = () => setDragOver(false);

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.file_temp_id !== id));
  };

  const updateFile = (id: string, updates: Partial<FileClassification>) => {
    setFiles((prev) =>
      prev.map((f) => (f.file_temp_id === id ? { ...f, ...updates } : f))
    );
  };

  const executeImport = async () => {
    if (!orgId || !user) return;

    const pdfFiles = files.filter(
      (f) => f.kind === "course_pdf" && f.selected_module_id && f.status === "pending"
    );

    if (pdfFiles.length === 0) {
      toast({
        title: "Aucun fichier à importer",
        description: "Sélectionnez un module pour chaque PDF",
        variant: "destructive",
      });
      return;
    }

    setImporting(true);

    for (const pdfFile of pdfFiles) {
      updateFile(pdfFile.file_temp_id, { status: "uploading" });

      try {
        const mod = modules.find((m) => m.id === pdfFile.selected_module_id);
        if (!mod) throw new Error("Module introuvable");

        const storagePath = `org/${orgId}/modules/${mod.code}/${pdfFile.file.name}`;

        // Upload to storage
        const { error: uploadErr } = await supabase.storage
          .from("course-pdfs")
          .upload(storagePath, pdfFile.file, {
            contentType: "application/pdf",
            upsert: true,
          });

        if (uploadErr) throw uploadErr;

        // Upsert module_assets
        const { error: dbErr } = await supabase
          .from("module_assets" as any)
          .upsert(
            {
              org_id: orgId,
              module_id: pdfFile.selected_module_id,
              asset_type: "course_pdf",
              title: pdfFile.title,
              storage_path: storagePath,
              is_primary: true,
              status: pdfFile.publish ? "published" : "draft",
              created_by: user.id,
            },
            { onConflict: "org_id,module_id,asset_type" }
          );

        if (dbErr) throw dbErr;

        updateFile(pdfFile.file_temp_id, { status: "done" });
      } catch (err: any) {
        console.error("Import error:", err);
        updateFile(pdfFile.file_temp_id, {
          status: "error",
          error_message: err.message,
        });
      }
    }

    setImporting(false);

    const doneCount = files.filter((f) => f.status === "done").length + pdfFiles.length;
    toast({ title: `${pdfFiles.length} fichier(s) importé(s)` });
  };

  const pendingFiles = files.filter((f) => f.status === "pending");
  const doneFiles = files.filter((f) => f.status === "done");
  const errorFiles = files.filter((f) => f.status === "error");

  const confidenceBadge = (c: number) => {
    if (c >= 0.9) return <Badge className="bg-primary/10 text-primary border-primary/20">Confiance haute</Badge>;
    if (c >= 0.6) return <Badge className="bg-secondary/10 text-secondary-foreground border-secondary/20">À vérifier</Badge>;
    return <Badge variant="destructive">Manuel requis</Badge>;
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-64" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-primary" />
            Import intelligent
          </h1>
          <p className="text-muted-foreground">
            Glissez-déposez vos fichiers — l'IA classifie automatiquement
          </p>
        </div>

        <Tabs defaultValue="pdf" className="w-full">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="pdf" className="gap-1.5">
              <FileText className="w-4 h-4" />
              Cours (PDF)
            </TabsTrigger>
            <TabsTrigger value="qcm" className="gap-1.5" disabled>
              <Brain className="w-4 h-4" />
              QCM
              <Badge variant="outline" className="ml-1 text-[10px]">Bientôt</Badge>
            </TabsTrigger>
            <TabsTrigger value="exam" className="gap-1.5" disabled>
              <GraduationCap className="w-4 h-4" />
              Examen blanc
              <Badge variant="outline" className="ml-1 text-[10px]">Bientôt</Badge>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pdf" className="space-y-4 mt-4">
            {/* Drop zone */}
            <div
              ref={dropRef}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
                dragOver
                  ? "border-primary bg-primary/5 scale-[1.01]"
                  : "border-muted-foreground/20 hover:border-primary/50 hover:bg-muted/50"
              }`}
              onClick={() => {
                const input = document.createElement("input");
                input.type = "file";
                input.multiple = true;
                input.accept = ".pdf";
                input.onchange = (e) => {
                  const target = e.target as HTMLInputElement;
                  if (target.files) handleFiles(target.files);
                };
                input.click();
              }}
            >
              <Upload className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="font-medium">
                Glissez-déposez vos PDF ici
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                ou cliquez pour parcourir • Jusqu'à 20 fichiers
              </p>
              {classifying && (
                <div className="absolute inset-0 bg-background/80 backdrop-blur-sm rounded-xl flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  <span className="text-sm font-medium">Classification IA en cours…</span>
                </div>
              )}
            </div>

            {/* Files list */}
            {files.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium text-sm">
                    {pendingFiles.length} fichier(s) en attente
                    {doneFiles.length > 0 && ` • ${doneFiles.length} importé(s)`}
                    {errorFiles.length > 0 && ` • ${errorFiles.length} erreur(s)`}
                  </h3>
                  {pendingFiles.length > 0 && (
                    <Button onClick={executeImport} disabled={importing}>
                      {importing ? (
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4 mr-1" />
                      )}
                      Appliquer l'import ({pendingFiles.filter((f) => f.selected_module_id).length})
                    </Button>
                  )}
                </div>

                {files.map((f) => (
                  <Card
                    key={f.file_temp_id}
                    className={`transition-all ${
                      f.status === "done"
                        ? "border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20"
                        : f.status === "error"
                        ? "border-destructive/30 bg-destructive/5"
                        : ""
                    }`}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        {/* Status icon */}
                        <div className="mt-1">
                          {f.status === "done" ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                          ) : f.status === "uploading" ? (
                            <Loader2 className="w-5 h-5 animate-spin text-primary" />
                          ) : f.status === "error" ? (
                            <AlertTriangle className="w-5 h-5 text-destructive" />
                          ) : (
                            <FileText className="w-5 h-5 text-muted-foreground" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0 space-y-2">
                          {/* Title + confidence */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm truncate">
                              {f.file.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              ({(f.file.size / 1024).toFixed(0)} KB)
                            </span>
                            {f.confidence > 0 && confidenceBadge(f.confidence)}
                          </div>

                          {/* Warnings */}
                          {f.warnings.length > 0 && (
                            <div className="text-xs text-amber-600 flex items-start gap-1">
                              <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                              {f.warnings.join(", ")}
                            </div>
                          )}

                          {f.error_message && (
                            <p className="text-xs text-destructive">{f.error_message}</p>
                          )}

                          {/* Controls */}
                          {f.status === "pending" && (
                            <div className="flex items-center gap-3 flex-wrap">
                              <div className="min-w-[200px]">
                                <Select
                                  value={f.selected_module_id ?? "none"}
                                  onValueChange={(v) =>
                                    updateFile(f.file_temp_id, {
                                      selected_module_id: v === "none" ? null : v,
                                    })
                                  }
                                >
                                  <SelectTrigger className="h-8 text-xs">
                                    <SelectValue placeholder="Module cible" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">— Sélectionner —</SelectItem>
                                    {modules.map((m) => (
                                      <SelectItem key={m.id} value={m.id}>
                                        {m.code} — {m.title}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>

                              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={f.publish}
                                  onChange={(e) =>
                                    updateFile(f.file_temp_id, { publish: e.target.checked })
                                  }
                                  className="rounded"
                                />
                                Publier maintenant
                              </label>
                            </div>
                          )}
                        </div>

                        {/* Remove */}
                        {f.status === "pending" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0"
                            onClick={() => removeFile(f.file_temp_id)}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}

                {/* Clear all done */}
                {doneFiles.length > 0 && doneFiles.length === files.length && (
                  <div className="text-center py-4">
                    <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600 mb-2" />
                    <p className="font-medium">Tous les fichiers ont été importés !</p>
                    <Button
                      variant="outline"
                      className="mt-2"
                      onClick={() => setFiles([])}
                    >
                      <RefreshCw className="w-4 h-4 mr-1" />
                      Nouvel import
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Empty state */}
            {files.length === 0 && (
              <Card>
                <CardContent className="pt-6 text-center space-y-2">
                  <FileText className="w-10 h-10 mx-auto text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Déposez vos cours PDF (1 par module). L'IA reconnaît automatiquement
                    les codes modules dans les noms de fichiers (ex: COMMUN_A.pdf, TAXI_FT.pdf).
                  </p>
                  <div className="flex flex-wrap gap-1 justify-center mt-2">
                    {modules.slice(0, 7).map((m) => (
                      <Badge key={m.id} variant="outline" className="text-[10px]">
                        {m.code}
                      </Badge>
                    ))}
                    {modules.length > 7 && (
                      <Badge variant="outline" className="text-[10px]">
                        +{modules.length - 7}
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
