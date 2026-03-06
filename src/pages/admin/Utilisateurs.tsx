import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Download, ShieldX, ShieldCheck, GraduationCap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { downloadCSV } from "@/lib/exports";
import { toast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface UserRow {
  user_id: string;
  name: string;
  email: string;
  role: string;
  formation: string | null;
  active: boolean;
  endDate: string | null;
  access_status: string;
  suspended_until: string | null;
  suspended_reason: string | null;
}

interface FormationItem {
  id: string;
  name: string;
  code: string;
}

export default function AdminUtilisateurs() {
  const { orgId } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [suspendDialog, setSuspendDialog] = useState<{ userId: string; name: string } | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendNote, setSuspendNote] = useState("");
  const [suspendUntil, setSuspendUntil] = useState("");
  const [acting, setActing] = useState(false);

  // Formation assignment
  const [formations, setFormations] = useState<FormationItem[]>([]);
  const [enrollDialog, setEnrollDialog] = useState<{ userId: string; name: string } | null>(null);
  const [selectedFormationId, setSelectedFormationId] = useState("");

  const fetchUsers = async () => {
    if (!orgId) { setLoading(false); return; }

    const { data: members } = await supabase
      .from("organization_members")
      .select("user_id, role, access_status, suspended_until, suspended_reason")
      .eq("org_id", orgId);

    if (!members || members.length === 0) { setLoading(false); return; }

    const userIds = members.map((m) => m.user_id);
    const memberMap = new Map(members.map((m) => [m.user_id, m]));

    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, first_name, last_name, formation_type, is_active, end_date")
      .in("user_id", userIds);

    const list: UserRow[] = (profiles ?? []).map((p) => {
      const member = memberMap.get(p.user_id);
      return {
        user_id: p.user_id,
        name: `${p.first_name} ${p.last_name}`.trim() || "Sans nom",
        email: "",
        role: member?.role ?? "org_learner",
        formation: p.formation_type ? p.formation_type.toUpperCase() : null,
        active: p.is_active,
        endDate: p.end_date,
        access_status: member?.access_status ?? "active",
        suspended_until: member?.suspended_until ?? null,
        suspended_reason: member?.suspended_reason ?? null,
      };
    });

    setUsers(list);
    setLoading(false);
  };

  const fetchFormations = async () => {
    if (!orgId) return;
    const { data } = await supabase
      .from("formations")
      .select("id, name, code")
      .eq("is_active", true)
      .order("code");
    setFormations(data ?? []);
  };

  useEffect(() => {
    fetchUsers();
    fetchFormations();
  }, [orgId]);

  const roleColors: Record<string, string> = {
    org_learner: "bg-primary text-primary-foreground",
    org_trainer: "bg-secondary text-secondary-foreground",
    org_admin: "bg-info text-info-foreground",
    org_owner: "bg-info text-info-foreground",
    org_staff: "bg-muted text-muted-foreground",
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
        Accès: u.access_status,
        "Date fin": u.endDate ?? "",
      })),
      "utilisateurs"
    );
  };

  const handleSuspendMember = async () => {
    if (!orgId || !suspendDialog) return;
    setActing(true);
    const { error } = await supabase.rpc("suspend_member", {
      p_org_id: orgId,
      p_user_id: suspendDialog.userId,
      p_until: suspendUntil ? new Date(suspendUntil).toISOString() : null,
      p_reason: suspendReason || "manual",
      p_note: suspendNote || null,
    });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Membre suspendu" });
      setSuspendDialog(null);
      setSuspendReason("");
      setSuspendNote("");
      setSuspendUntil("");
      await fetchUsers();
    }
    setActing(false);
  };

  const handleReactivateMember = async (userId: string) => {
    if (!orgId) return;
    setActing(true);
    const { error } = await supabase.rpc("reactivate_member", {
      p_org_id: orgId,
      p_user_id: userId,
      p_note: null,
    });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Membre réactivé" });
      await fetchUsers();
    }
    setActing(false);
  };

  const handleAssignFormation = async () => {
    if (!orgId || !enrollDialog || !selectedFormationId) return;
    setActing(true);
    const { error } = await supabase.rpc("create_enrollment_for_user", {
      p_user_id: enrollDialog.userId,
      p_formation_id: selectedFormationId,
    });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Formation assignée avec succès" });
      setEnrollDialog(null);
      setSelectedFormationId("");
    }
    setActing(false);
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
              <SelectItem value="org_learner">Apprenant</SelectItem>
              <SelectItem value="org_trainer">Formateur</SelectItem>
              <SelectItem value="org_admin">Admin</SelectItem>
              <SelectItem value="org_owner">Propriétaire</SelectItem>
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
                          {u.access_status === "suspended" && (
                            <Badge variant="destructive" className="text-xs">
                              <ShieldX className="w-3 h-3 mr-1" />Suspendu
                            </Badge>
                          )}
                          {!u.active && u.access_status !== "suspended" && (
                            <Badge variant="outline" className="text-destructive border-destructive">Expiré</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{u.formation ?? "—"}</p>
                        {u.suspended_reason && u.access_status === "suspended" && (
                          <p className="text-xs text-destructive">{u.suspended_reason}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={roleColors[u.role] || "bg-muted text-muted-foreground"}>{u.role}</Badge>
                      {u.endDate && <span className="text-xs text-muted-foreground hidden sm:inline">→ {u.endDate}</span>}
                      {/* Assign formation button for learners */}
                      {(u.role === "org_learner") && formations.length > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEnrollDialog({ userId: u.user_id, name: u.name })}
                        >
                          <GraduationCap className="w-3.5 h-3.5 mr-1" />Formation
                        </Button>
                      )}
                      {u.access_status === "suspended" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={acting}
                          onClick={() => handleReactivateMember(u.user_id)}
                        >
                          <ShieldCheck className="w-3.5 h-3.5 mr-1" />Réactiver
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setSuspendDialog({ userId: u.user_id, name: u.name })}
                        >
                          <ShieldX className="w-3.5 h-3.5 mr-1" />Suspendre
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Suspend Member Dialog */}
      <Dialog open={!!suspendDialog} onOpenChange={(open) => !open && setSuspendDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suspendre {suspendDialog?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Raison</Label>
              <Input value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} placeholder="Non-paiement, comportement..." />
            </div>
            <div>
              <Label>Note interne</Label>
              <Input value={suspendNote} onChange={(e) => setSuspendNote(e.target.value)} placeholder="Optionnel..." />
            </div>
            <div>
              <Label>Suspendre jusqu'au (optionnel)</Label>
              <Input type="date" value={suspendUntil} onChange={(e) => setSuspendUntil(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSuspendDialog(null)}>Annuler</Button>
              <Button variant="destructive" disabled={acting} onClick={handleSuspendMember}>
                Confirmer la suspension
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign Formation Dialog */}
      <Dialog open={!!enrollDialog} onOpenChange={(open) => !open && setEnrollDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assigner une formation à {enrollDialog?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Formation</Label>
              <Select value={selectedFormationId} onValueChange={setSelectedFormationId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choisir une formation" />
                </SelectTrigger>
                <SelectContent>
                  {formations.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEnrollDialog(null)}>Annuler</Button>
              <Button disabled={!selectedFormationId || acting} onClick={handleAssignFormation}>
                Assigner la formation
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
  const { orgId } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [suspendDialog, setSuspendDialog] = useState<{ userId: string; name: string } | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendNote, setSuspendNote] = useState("");
  const [suspendUntil, setSuspendUntil] = useState("");
  const [acting, setActing] = useState(false);

  const fetchUsers = async () => {
    if (!orgId) { setLoading(false); return; }

    const { data: members } = await supabase
      .from("organization_members")
      .select("user_id, role, access_status, suspended_until, suspended_reason")
      .eq("org_id", orgId);

    if (!members || members.length === 0) { setLoading(false); return; }

    const userIds = members.map((m) => m.user_id);
    const memberMap = new Map(members.map((m) => [m.user_id, m]));

    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, first_name, last_name, formation_type, is_active, end_date")
      .in("user_id", userIds);

    const list: UserRow[] = (profiles ?? []).map((p) => {
      const member = memberMap.get(p.user_id);
      return {
        user_id: p.user_id,
        name: `${p.first_name} ${p.last_name}`.trim() || "Sans nom",
        email: "",
        role: member?.role ?? "org_learner",
        formation: p.formation_type ? p.formation_type.toUpperCase() : null,
        active: p.is_active,
        endDate: p.end_date,
        access_status: member?.access_status ?? "active",
        suspended_until: member?.suspended_until ?? null,
        suspended_reason: member?.suspended_reason ?? null,
      };
    });

    setUsers(list);
    setLoading(false);
  };

  useEffect(() => { fetchUsers(); }, [orgId]);

  const roleColors: Record<string, string> = {
    org_learner: "bg-primary text-primary-foreground",
    org_trainer: "bg-secondary text-secondary-foreground",
    org_admin: "bg-info text-info-foreground",
    org_owner: "bg-info text-info-foreground",
    org_staff: "bg-muted text-muted-foreground",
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
        Accès: u.access_status,
        "Date fin": u.endDate ?? "",
      })),
      "utilisateurs"
    );
  };

  const handleSuspendMember = async () => {
    if (!orgId || !suspendDialog) return;
    setActing(true);
    const { error } = await supabase.rpc("suspend_member", {
      p_org_id: orgId,
      p_user_id: suspendDialog.userId,
      p_until: suspendUntil ? new Date(suspendUntil).toISOString() : null,
      p_reason: suspendReason || "manual",
      p_note: suspendNote || null,
    });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Membre suspendu" });
      setSuspendDialog(null);
      setSuspendReason("");
      setSuspendNote("");
      setSuspendUntil("");
      await fetchUsers();
    }
    setActing(false);
  };

  const handleReactivateMember = async (userId: string) => {
    if (!orgId) return;
    setActing(true);
    const { error } = await supabase.rpc("reactivate_member", {
      p_org_id: orgId,
      p_user_id: userId,
      p_note: null,
    });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Membre réactivé" });
      await fetchUsers();
    }
    setActing(false);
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
              <SelectItem value="org_learner">Apprenant</SelectItem>
              <SelectItem value="org_trainer">Formateur</SelectItem>
              <SelectItem value="org_admin">Admin</SelectItem>
              <SelectItem value="org_owner">Propriétaire</SelectItem>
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
                          {u.access_status === "suspended" && (
                            <Badge variant="destructive" className="text-xs">
                              <ShieldX className="w-3 h-3 mr-1" />Suspendu
                            </Badge>
                          )}
                          {!u.active && u.access_status !== "suspended" && (
                            <Badge variant="outline" className="text-destructive border-destructive">Expiré</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{u.formation ?? "—"}</p>
                        {u.suspended_reason && u.access_status === "suspended" && (
                          <p className="text-xs text-destructive">{u.suspended_reason}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={roleColors[u.role] || "bg-muted text-muted-foreground"}>{u.role}</Badge>
                      {u.endDate && <span className="text-xs text-muted-foreground hidden sm:inline">→ {u.endDate}</span>}
                      {u.access_status === "suspended" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={acting}
                          onClick={() => handleReactivateMember(u.user_id)}
                        >
                          <ShieldCheck className="w-3.5 h-3.5 mr-1" />Réactiver
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setSuspendDialog({ userId: u.user_id, name: u.name })}
                        >
                          <ShieldX className="w-3.5 h-3.5 mr-1" />Suspendre
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Suspend Member Dialog */}
      <Dialog open={!!suspendDialog} onOpenChange={(open) => !open && setSuspendDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suspendre {suspendDialog?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Raison</Label>
              <Input value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} placeholder="Non-paiement, comportement..." />
            </div>
            <div>
              <Label>Note interne</Label>
              <Input value={suspendNote} onChange={(e) => setSuspendNote(e.target.value)} placeholder="Optionnel..." />
            </div>
            <div>
              <Label>Suspendre jusqu'au (optionnel)</Label>
              <Input type="date" value={suspendUntil} onChange={(e) => setSuspendUntil(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSuspendDialog(null)}>Annuler</Button>
              <Button variant="destructive" disabled={acting} onClick={handleSuspendMember}>
                Confirmer la suspension
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
