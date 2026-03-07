import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Award, Download, Search, Ban } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useOrgId } from "@/hooks/useOrgId";
import { toast } from "sonner";
import { downloadCSV } from "@/lib/exports";

interface CertRow {
  id: string;
  certificate_number: string;
  user_id: string;
  first_name: string;
  last_name: string;
  formation_name: string;
  issued_at: string;
  status: string;
}

export default function AdminCertificats() {
  const { user } = useAuth();
  const { orgId } = useOrgId();
  const [loading, setLoading] = useState(true);
  const [certs, setCerts] = useState<CertRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [formations, setFormations] = useState<{ id: string; name: string }[]>([]);
  const [formationFilter, setFormationFilter] = useState("all");

  useEffect(() => {
    if (!orgId) return;
    loadData();
  }, [orgId]);

  const loadData = async () => {
    if (!orgId) return;
    const { data } = await supabase.from("certificates" as any)
      .select("id, certificate_number, user_id, issued_at, status, formation_id, formations(name), profiles(first_name, last_name)")
      .eq("org_id", orgId)
      .order("issued_at", { ascending: false });

    setCerts((data ?? []).map((c: any) => ({
      id: c.id,
      certificate_number: c.certificate_number,
      user_id: c.user_id,
      first_name: c.profiles?.first_name ?? "",
      last_name: c.profiles?.last_name ?? "",
      formation_name: c.formations?.name ?? "",
      issued_at: c.issued_at,
      status: c.status,
    })));

    const { data: fData } = await supabase.from("formations").select("id, name").eq("org_id", orgId);
    setFormations(fData ?? []);
    setLoading(false);
  };

  const handleRevoke = async (certId: string) => {
    const reason = prompt("Raison de la révocation :");
    if (!reason) return;
    const { error } = await supabase.rpc("revoke_certificate", { p_certificate_id: certId, p_reason: reason });
    if (error) { toast.error(error.message); return; }
    toast.success("Certificat révoqué");
    loadData();
  };

  const filtered = certs.filter(c => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    if (formationFilter !== "all" && c.formation_name !== formationFilter) return false;
    if (search) {
      const s = search.toLowerCase();
      return c.first_name.toLowerCase().includes(s) || c.last_name.toLowerCase().includes(s) || c.certificate_number.toLowerCase().includes(s);
    }
    return true;
  });

  const exportData = () => {
    downloadCSV(filtered.map(c => ({
      "Numéro": c.certificate_number,
      "Apprenant": `${c.first_name} ${c.last_name}`,
      "Formation": c.formation_name,
      "Date": new Date(c.issued_at).toLocaleDateString("fr-FR"),
      "Statut": c.status,
    })), "certificats");
  };

  if (loading) return <AppLayout><div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div></AppLayout>;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><Award className="w-6 h-6 text-primary" /> Certificats</h1>
            <p className="text-muted-foreground text-sm">{filtered.length} certificat{filtered.length > 1 ? "s" : ""}</p>
          </div>
          <Button variant="outline" size="sm" onClick={exportData}>
            <Download className="w-4 h-4 mr-1" /> Export CSV
          </Button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Rechercher…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous</SelectItem>
              <SelectItem value="issued">Délivrés</SelectItem>
              <SelectItem value="revoked">Révoqués</SelectItem>
            </SelectContent>
          </Select>
          <Select value={formationFilter} onValueChange={setFormationFilter}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="Formation" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes formations</SelectItem>
              {formations.map(f => <SelectItem key={f.id} value={f.name}>{f.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left p-3 font-medium">N°</th>
                    <th className="text-left p-3 font-medium">Apprenant</th>
                    <th className="text-left p-3 font-medium">Formation</th>
                    <th className="text-left p-3 font-medium">Date</th>
                    <th className="text-left p-3 font-medium">Statut</th>
                    <th className="text-right p-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(c => (
                    <tr key={c.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="p-3 font-mono text-xs">{c.certificate_number}</td>
                      <td className="p-3">{c.first_name} {c.last_name}</td>
                      <td className="p-3">{c.formation_name}</td>
                      <td className="p-3">{new Date(c.issued_at).toLocaleDateString("fr-FR")}</td>
                      <td className="p-3">
                        <Badge variant={c.status === "issued" ? "default" : "destructive"}>
                          {c.status === "issued" ? "Délivré" : "Révoqué"}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        {c.status === "issued" && (
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => handleRevoke(c.id)}>
                            <Ban className="w-3 h-3 mr-1" /> Révoquer
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Aucun certificat</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
