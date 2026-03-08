import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Plus, Users, Trash2, UserPlus, Download, Eye, EyeOff, CalendarDays } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { downloadCSV } from "@/lib/exports";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Cohort {
  id: string;
  name: string;
  formation_type: string;
  start_date: string;
  end_date: string;
  status: string;
  memberCount: number;
  sessionCount: number;
}

interface AvailableUser {
  user_id: string;
  name: string;
  role: string;
}

export default function AdminPromotions() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState<string | null>(null);
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);

  const [newName, setNewName] = useState("");
  const [newFormation, setNewFormation] = useState("vtc");
  const [newStart, setNewStart] = useState("");
  const [newEnd, setNewEnd] = useState("");
  const [creating, setCreating] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRole, setSelectedRole] = useState("learner");

  const fetchCohorts = async () => {
    const [cohortsRes, membersRes, sessionsRes] = await Promise.all([
      supabase.from("cohorts").select("id, name, formation_type, start_date, end_date, status"),
      supabase.from("cohort_members").select("cohort_id"),
      supabase.from("training_sessions").select("cohort_id"),
    ]);

    const memberCounts = new Map<string, number>();
    (membersRes.data ?? []).forEach((m) =>
      memberCounts.set(m.cohort_id, (memberCounts.get(m.cohort_id) ?? 0) + 1)
    );
    const sessionCounts = new Map<string, number>();
    (sessionsRes.data ?? []).forEach((s) =>
      sessionCounts.set(s.cohort_id, (sessionCounts.get(s.cohort_id) ?? 0) + 1)
    );

    setCohorts(
      (cohortsRes.data ?? []).map((c: any) => ({
        ...c,
        status: c.status ?? "draft",
        memberCount: memberCounts.get(c.id) ?? 0,
        sessionCount: sessionCounts.get(c.id) ?? 0,
      }))
    );
    setLoading(false);
  };

  const fetchAvailableUsers = async () => {
    const { data: roles } = await supabase.from("user_roles").select("user_id, role");
    const userIds = (roles ?? []).map((r) => r.user_id);
    const roleMap = new Map((roles ?? []).map((r) => [r.user_id, r.role]));
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, first_name, last_name")
      .in("user_id", userIds.length > 0 ? userIds : ["none"]);
    setAvailableUsers(
      (profiles ?? []).map((p) => ({
        user_id: p.user_id,
        name: `${p.first_name} ${p.last_name}`.trim() || "Sans nom",
        role: roleMap.get(p.user_id) ?? "apprenant",
      }))
    );
  };

  useEffect(() => {
    fetchCohorts();
  }, []);

  const handleCreate = async () => {
    if (!newName || !newStart || !newEnd) return;
    setCreating(true);
    const { error } = await supabase.from("cohorts").insert({
      name: newName,
      formation_type: newFormation as any,
      start_date: newStart,
      end_date: newEnd,
      created_by: user!.id,
      status: "draft",
    });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Promotion créée" });
      setCreateOpen(false);
      setNewName("");
      setNewStart("");
      setNewEnd("");
      await fetchCohorts();
    }
    setCreating(false);
  };

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "published" ? "draft" : "published";
    const { error } = await supabase
      .from("cohorts")
      .update({ status: newStatus } as any)
      .eq("id", id);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: newStatus === "published" ? "Promotion publiée" : "Promotion dépubliée" });
      await fetchCohorts();
    }
  };

  const handleAssign = async (cohortId: string) => {
    if (!selectedUserId) return;
    const { error } = await supabase.from("cohort_members").insert({
      cohort_id: cohortId,
      user_id: selectedUserId,
      role_in_cohort: selectedRole,
    });
    if (error) {
      toast({
        title: "Erreur",
        description: error.message.includes("duplicate") ? "Déjà affecté" : error.message,
        variant: "destructive",
      });
    } else {
      toast({ title: "Membre ajouté" });
      setAssignOpen(null);
      setSelectedUserId("");
      await fetchCohorts();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("cohorts").delete().eq("id", id);
    if (!error) {
      toast({ title: "Promotion supprimée" });
      fetchCohorts();
    }
  };

  const handleExport = () => {
    downloadCSV(
      cohorts.map((c) => ({
        Nom: c.name,
        Formation: c.formation_type.toUpperCase(),
        Début: c.start_date,
        Fin: c.end_date,
        Statut: c.status === "published" ? "Publiée" : "Brouillon",
        Membres: c.memberCount,
      })),
      "promotions"
    );
  };

  const formationColors: Record<string, string> = {
    vtc: "bg-primary text-primary-foreground",
    taxi: "bg-secondary text-secondary-foreground",
    vmdtr: "bg-info text-info-foreground",
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Promotions</h1>
            <p className="text-muted-foreground">{cohorts.length} promotion(s)</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="w-4 h-4 mr-2" />
              CSV
            </Button>
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Créer
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Nouvelle promotion</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Nom</Label>
                    <Input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="VTC Initiale - Mars 2026"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Formation</Label>
                    <Select value={newFormation} onValueChange={setNewFormation}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="vtc">VTC</SelectItem>
                        <SelectItem value="taxi">Taxi</SelectItem>
                        <SelectItem value="vmdtr">VMDTR</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Date début</Label>
                      <Input type="date" value={newStart} onChange={(e) => setNewStart(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Date fin</Label>
                      <Input type="date" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} />
                    </div>
                  </div>
                  <Button className="w-full" onClick={handleCreate} disabled={creating}>
                    {creating ? "Création..." : "Créer la promotion"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {cohorts.length === 0 ? (
          <Card>
            <CardContent className="pt-5 pb-4 text-center">
              <p className="text-sm text-muted-foreground">
                Aucune promotion. Cliquez sur "Créer" pour commencer.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {cohorts.map((c) => (
              <Card key={c.id} className={c.status !== "published" ? "opacity-60" : ""}>
                <CardContent className="pt-5 pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Users className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{c.name}</p>
                          {c.status !== "published" && (
                            <Badge variant="outline" className="text-xs">
                              <EyeOff className="w-3 h-3 mr-1" />
                              Brouillon
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {c.start_date} → {c.end_date} · {c.memberCount} membre(s) · {c.sessionCount} session(s)
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={formationColors[c.formation_type]}>
                        {c.formation_type.toUpperCase()}
                      </Badge>
                      <div className="flex items-center gap-1.5" title={c.status === "published" ? "Publiée" : "Brouillon"}>
                        <Switch
                          checked={c.status === "published"}
                          onCheckedChange={() => handleToggleStatus(c.id, c.status)}
                        />
                        {c.status === "published" ? (
                          <Eye className="w-4 h-4 text-primary" />
                        ) : (
                          <EyeOff className="w-4 h-4 text-muted-foreground" />
                        )}
                      </div>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        title="Voir les sessions"
                        onClick={() => navigate(`/admin/sessions?cohort=${c.id}`)}
                      >
                        <CalendarDays className="w-4 h-4" />
                      </Button>
                      <Dialog
                        open={assignOpen === c.id}
                        onOpenChange={(open) => {
                          setAssignOpen(open ? c.id : null);
                          if (open) fetchAvailableUsers();
                        }}
                      >
                        <DialogTrigger asChild>
                          <Button variant="outline" size="icon" className="h-8 w-8">
                            <UserPlus className="w-4 h-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Ajouter un membre à {c.name}</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label>Utilisateur</Label>
                              <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                                <SelectTrigger>
                                  <SelectValue placeholder="Sélectionner..." />
                                </SelectTrigger>
                                <SelectContent>
                                  {availableUsers.map((u) => (
                                    <SelectItem key={u.user_id} value={u.user_id}>
                                      {u.name} ({u.role})
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label>Rôle dans la promotion</Label>
                              <Select value={selectedRole} onValueChange={setSelectedRole}>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="learner">Apprenant</SelectItem>
                                  <SelectItem value="trainer">Formateur</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <Button className="w-full" onClick={() => handleAssign(c.id)}>
                              Ajouter
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => handleDelete(c.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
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
