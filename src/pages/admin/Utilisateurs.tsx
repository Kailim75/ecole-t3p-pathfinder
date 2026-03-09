import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Search, Download, ShieldX, ShieldCheck, GraduationCap, UserMinus, Trash2, Eye, Phone, CalendarDays, Mail, UserPlus } from "lucide-react";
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
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";

interface UserRow {
  user_id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: string;
  formation: string | null;
  active: boolean;
  startDate: string | null;
  endDate: string | null;
  avatarUrl: string | null;
  access_status: string;
  suspended_until: string | null;
  suspended_reason: string | null;
  createdAt: string;
}

interface UserEnrollment {
  id: string;
  status: string;
  created_at: string;
  formation_name: string;
  formation_code: string;
}

interface FormationItem {
  id: string;
  name: string;
  code: string;
}

export default function AdminUtilisateurs() {
  const { orgId, session } = useAuth();
  const navigate = useNavigate();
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

  // Remove / Delete
  const [removeDialog, setRemoveDialog] = useState<{ userId: string; name: string } | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{ userId: string; name: string } | null>(null);

  // Orphan users (not in any org)
  interface OrphanUser { user_id: string; first_name: string; last_name: string; phone: string | null; created_at: string; }
  const [orphans, setOrphans] = useState<OrphanUser[]>([]);

  // Profile detail
  const [profileUser, setProfileUser] = useState<UserRow | null>(null);
  const [profileEmail, setProfileEmail] = useState<string | null>(null);
  const [profileEnrollments, setProfileEnrollments] = useState<UserEnrollment[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);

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
      .select("user_id, first_name, last_name, phone, formation_type, is_active, start_date, end_date, avatar_url, created_at")
      .in("user_id", userIds);

    const list: UserRow[] = (profiles ?? []).map((p) => {
      const member = memberMap.get(p.user_id);
      return {
        user_id: p.user_id,
        name: `${p.first_name} ${p.last_name}`.trim() || "Sans nom",
        firstName: p.first_name,
        lastName: p.last_name,
        email: "",
        phone: p.phone ?? null,
        role: member?.role ?? "org_learner",
        formation: p.formation_type ? p.formation_type.toUpperCase() : null,
        active: p.is_active,
        startDate: p.start_date,
        endDate: p.end_date,
        avatarUrl: p.avatar_url ?? null,
        access_status: member?.access_status ?? "active",
        suspended_until: member?.suspended_until ?? null,
        suspended_reason: member?.suspended_reason ?? null,
        createdAt: p.created_at,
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

  const fetchOrphans = async () => {
    const { data } = await supabase.rpc("list_orphan_profiles");
    setOrphans((data as OrphanUser[]) ?? []);
  };

  useEffect(() => {
    fetchUsers();
    fetchFormations();
    fetchOrphans();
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

  const handleRemoveMember = async () => {
    if (!orgId || !removeDialog) return;
    setActing(true);
    const { error } = await supabase.rpc("remove_org_member", {
      p_org_id: orgId,
      p_user_id: removeDialog.userId,
      p_note: null,
    });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Membre retiré de l'organisation" });
      setRemoveDialog(null);
      await fetchUsers();
    }
    setActing(false);
  };

  const openProfile = async (u: UserRow) => {
    setProfileUser(u);
    setProfileEmail(null);
    setProfileEnrollments([]);
    setProfileLoading(true);

    const [enrollRes, emailRes] = await Promise.all([
      supabase
        .from("enrollments")
        .select("id, status, created_at, formations(name, code)")
        .eq("user_id", u.user_id)
        .order("created_at", { ascending: false }),
      supabase.rpc("get_user_email", { p_user_id: u.user_id }),
    ]);

    setProfileEmail((emailRes.data as string) ?? null);
    const enrollments: UserEnrollment[] = (enrollRes.data ?? []).map((e: any) => ({
      id: e.id,
      status: e.status,
      created_at: e.created_at,
      formation_name: e.formations?.name ?? "",
      formation_code: e.formations?.code ?? "",
    }));
    setProfileEnrollments(enrollments);
    setProfileLoading(false);
  };

  const handleDeleteUser = async () => {
    if (!orgId || !deleteDialog || !session?.access_token) return;
    setActing(true);
    try {
      const { data, error } = await supabase.functions.invoke("delete-user", {
        body: { user_id: deleteDialog.userId, org_id: orgId },
      });
      if (error) {
        toast({ title: "Erreur", description: error.message, variant: "destructive" });
      } else if (data?.error) {
        toast({ title: "Erreur", description: data.error, variant: "destructive" });
      } else {
        toast({ title: data?.full_delete ? "Compte supprimé définitivement" : "Membre retiré (compte conservé dans d'autres organisations)" });
        setDeleteDialog(null);
        await fetchUsers();
      }
    } catch (err: any) {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    }
    setActing(false);
  };

  const handleAttachOrphan = async (orphanUserId: string) => {
    setActing(true);
    const { data, error } = await supabase.rpc("attach_user_to_org", {
      p_user_id: orphanUserId,
      p_role: "org_learner",
    });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Utilisateur rattaché à l'organisation" });
      await Promise.all([fetchUsers(), fetchOrphans()]);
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
                    <div className="flex items-center gap-3 cursor-pointer" onClick={() => openProfile(u)}>
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                        {u.avatarUrl ? (
                          <img src={u.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover" />
                        ) : (
                          u.name.split(" ").map((n) => n[0]).join("").slice(0, 2)
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm hover:underline">{u.name}</p>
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
                    <div className="flex items-center gap-2 flex-wrap justify-end">
                      <Badge className={roleColors[u.role] || "bg-muted text-muted-foreground"}>{u.role}</Badge>
                      {u.endDate && <span className="text-xs text-muted-foreground hidden sm:inline">→ {u.endDate}</span>}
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
                      {u.role !== "org_owner" && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() => setRemoveDialog({ userId: u.user_id, name: u.name })}
                          >
                            <UserMinus className="w-3.5 h-3.5 mr-1" />Retirer
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteDialog({ userId: u.user_id, name: u.name })}
                          >
                            <Trash2 className="w-3.5 h-3.5 mr-1" />Supprimer
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Orphan users section */}
        {orphans.length > 0 && (
          <div className="space-y-3 mt-6">
            <div>
              <h2 className="text-lg font-semibold">Inscrits non rattachés ({orphans.length})</h2>
              <p className="text-xs text-muted-foreground">Ces utilisateurs se sont inscrits mais ne sont pas encore rattachés à votre organisation.</p>
            </div>
            {orphans.map((o) => (
              <Card key={o.user_id} className="border-dashed">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-sm font-bold text-muted-foreground">
                        {`${o.first_name} ${o.last_name}`.trim().split(" ").map((n) => n[0]).join("").slice(0, 2) || "?"}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{`${o.first_name} ${o.last_name}`.trim() || "Sans nom"}</p>
                        <p className="text-xs text-muted-foreground">Inscrit le {new Date(o.created_at).toLocaleDateString("fr-FR")}</p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      disabled={acting}
                      onClick={() => handleAttachOrphan(o.user_id)}
                    >
                      <UserPlus className="w-3.5 h-3.5 mr-1" />Rattacher
                    </Button>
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

      {/* Remove Member Confirmation */}
      <AlertDialog open={!!removeDialog} onOpenChange={(open) => !open && setRemoveDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer {removeDialog?.name} de l'organisation ?</AlertDialogTitle>
            <AlertDialogDescription>
              L'utilisateur sera retiré de cette organisation. Son compte restera actif et pourra être ré-invité ultérieurement. Ses inscriptions dans cette organisation seront supprimées.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={acting}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={acting}
              onClick={handleRemoveMember}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Retirer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete User Permanently Confirmation */}
      <AlertDialog open={!!deleteDialog} onOpenChange={(open) => !open && setDeleteDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer définitivement le compte de {deleteDialog?.name} ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action est irréversible. Le compte sera supprimé définitivement de la plateforme, ainsi que toutes ses données (inscriptions, progression, documents). Si l'utilisateur est membre d'autres organisations, seule son appartenance à cette organisation sera retirée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={acting}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={acting}
              onClick={handleDeleteUser}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Supprimer définitivement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Profile Detail Dialog */}
      <Dialog open={!!profileUser} onOpenChange={(open) => !open && setProfileUser(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Profil de {profileUser?.name}</DialogTitle>
            <DialogDescription>Détails complets du compte</DialogDescription>
          </DialogHeader>
          {profileUser && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-lg font-bold text-primary shrink-0">
                  {profileUser.avatarUrl ? (
                    <img src={profileUser.avatarUrl} alt="" className="w-16 h-16 rounded-full object-cover" />
                  ) : (
                    profileUser.name.split(" ").map((n) => n[0]).join("").slice(0, 2)
                  )}
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-lg">{profileUser.firstName} {profileUser.lastName}</p>
                  <Badge className={roleColors[profileUser.role] || "bg-muted text-muted-foreground"}>{profileUser.role}</Badge>
                  {profileUser.access_status === "suspended" && (
                    <Badge variant="destructive" className="ml-1 text-xs">Suspendu</Badge>
                  )}
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="w-4 h-4" />
                  <span>{profileUser.phone || "Non renseigné"}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <GraduationCap className="w-4 h-4" />
                  <span>{profileUser.formation || "Aucune"}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CalendarDays className="w-4 h-4" />
                  <span>Début : {profileUser.startDate || "—"}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CalendarDays className="w-4 h-4" />
                  <span>Fin : {profileUser.endDate || "—"}</span>
                </div>
                <div className="col-span-2 flex items-center gap-2 text-muted-foreground">
                  <Mail className="w-4 h-4" />
                  <span>{profileEmail || "Chargement..."}</span>
                </div>
                <div className="col-span-2 flex items-center gap-2 text-muted-foreground">
                  <CalendarDays className="w-4 h-4" />
                  <span>Inscrit le {new Date(profileUser.createdAt).toLocaleDateString("fr-FR")}</span>
                </div>
              </div>

              {profileUser.access_status === "suspended" && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive space-y-1">
                  <p className="font-medium">Compte suspendu</p>
                  {profileUser.suspended_reason && <p>Raison : {profileUser.suspended_reason}</p>}
                  {profileUser.suspended_until && <p>Jusqu'au : {new Date(profileUser.suspended_until).toLocaleDateString("fr-FR")}</p>}
                </div>
              )}

              <Separator />

              <div>
                <p className="font-medium text-sm mb-2">Inscriptions ({profileEnrollments.length})</p>
                {profileLoading ? (
                  <Skeleton className="h-10 w-full" />
                ) : profileEnrollments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Aucune inscription</p>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {profileEnrollments.map((e) => (
                      <div key={e.id} className="flex items-center justify-between bg-muted/50 rounded-md px-3 py-2 text-sm">
                        <div>
                          <p className="font-medium">{e.formation_name}</p>
                          <p className="text-xs text-muted-foreground">{e.formation_code.toUpperCase()} — {new Date(e.created_at).toLocaleDateString("fr-FR")}</p>
                        </div>
                        <Badge variant={e.status === "active" ? "default" : "outline"}>{e.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
