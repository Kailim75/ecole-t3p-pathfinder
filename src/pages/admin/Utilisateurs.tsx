import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, UserPlus, MoreVertical, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { downloadCSV } from "@/lib/exports";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface UserRow {
  user_id: string;
  name: string;
  email: string;
  role: string;
  formation: string | null;
  active: boolean;
  endDate: string | null;
}

export default function AdminUtilisateurs() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    const fetchUsers = async () => {
      const { data: roles } = await supabase.from("user_roles").select("user_id, role");
      const roleMap = new Map((roles ?? []).map((r) => [r.user_id, r.role]));
      const userIds = [...roleMap.keys()];

      if (userIds.length === 0) { setLoading(false); return; }

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, formation_type, is_active, end_date")
        .in("user_id", userIds);

      const list: UserRow[] = (profiles ?? []).map((p) => ({
        user_id: p.user_id,
        name: `${p.first_name} ${p.last_name}`.trim() || "Sans nom",
        email: "",
        role: roleMap.get(p.user_id) ?? "apprenant",
        formation: p.formation_type ? p.formation_type.toUpperCase() : null,
        active: p.is_active,
        endDate: p.end_date,
      }));

      setUsers(list);
      setLoading(false);
    };
    fetchUsers();
  }, []);

  const roleColors: Record<string, string> = {
    apprenant: "bg-primary text-primary-foreground",
    formateur: "bg-secondary text-secondary-foreground",
    admin: "bg-info text-info-foreground",
  };

  const filtered = users.filter((u) => {
    const matchSearch = u.name.toLowerCase().includes(search.toLowerCase());
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    return matchSearch && matchRole;
  });

  const handleExport = () => {
    downloadCSV(
      filtered.map((u) => ({
        Nom: u.name,
        Rôle: u.role,
        Formation: u.formation ?? "",
        Actif: u.active ? "Oui" : "Non",
        "Date fin": u.endDate ?? "",
      })),
      "utilisateurs"
    );
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-full" />
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16" />)}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Utilisateurs</h1>
            <p className="text-muted-foreground">{users.length} utilisateur(s)</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="w-4 h-4 mr-2" />CSV
            </Button>
          </div>
        </div>

        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
            <Input placeholder="Rechercher..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Rôle" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous</SelectItem>
              <SelectItem value="apprenant">Apprenant</SelectItem>
              <SelectItem value="formateur">Formateur</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {filtered.length === 0 ? (
          <Card><CardContent className="pt-5 pb-4"><p className="text-sm text-muted-foreground">Aucun utilisateur trouvé</p></CardContent></Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((u) => (
              <Card key={u.user_id}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                        {u.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm">{u.name}</p>
                          {!u.active && <Badge variant="outline" className="text-destructive border-destructive">Expiré</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground">{u.formation ?? "—"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={roleColors[u.role]}>{u.role}</Badge>
                      {u.endDate && <span className="text-xs text-muted-foreground hidden sm:inline">→ {u.endDate}</span>}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
