import { useState, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Users, Palette, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

interface OrgMember {
  id: string;
  user_id: string;
  role: string;
  profile?: { first_name: string; last_name: string; user_id: string };
}

interface Branding {
  logo_url: string | null;
  primary_color: string;
  email_from_name: string | null;
  footer_text: string | null;
}

const roleLabels: Record<string, string> = {
  org_owner: "Propriétaire",
  org_admin: "Admin centre",
  org_trainer: "Formateur",
  org_staff: "Staff",
  org_learner: "Apprenant",
};

export default function AdminCentre() {
  const { orgId, orgName, user } = useAuth();
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [branding, setBranding] = useState<Branding>({ logo_url: null, primary_color: "#6366f1", email_from_name: null, footer_text: null });
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteUserId, setInviteUserId] = useState("");
  const [inviteRole, setInviteRole] = useState("org_learner");

  useEffect(() => {
    if (!orgId) return;
    const fetch = async () => {
      setLoading(true);
      const [mRes, bRes] = await Promise.all([
        supabase.from("organization_members").select("id, user_id, role").eq("org_id", orgId),
        supabase.from("org_branding").select("*").eq("org_id", orgId).maybeSingle(),
      ]);
      if (mRes.data) {
        const userIds = mRes.data.map(m => m.user_id);
        const { data: profiles } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
        const profileMap = new Map((profiles || []).map(p => [p.user_id, p]));
        setMembers(mRes.data.map(m => ({ ...m, profile: profileMap.get(m.user_id) })) as OrgMember[]);
      }
      if (bRes.data) {
        setBranding({
          logo_url: bRes.data.logo_url,
          primary_color: bRes.data.primary_color || "#6366f1",
          email_from_name: bRes.data.email_from_name,
          footer_text: bRes.data.footer_text,
        });
      }
      setLoading(false);
    };
    fetch();
  }, [orgId]);

  const saveBranding = async () => {
    if (!orgId) return;
    const { error } = await supabase.from("org_branding").upsert({
      org_id: orgId,
      ...branding,
      updated_at: new Date().toISOString(),
    });
    if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Branding sauvegardé" });
  };

  const inviteMember = async () => {
    if (!orgId || !inviteUserId) return;
    const { error } = await supabase.from("organization_members").insert({
      org_id: orgId,
      user_id: inviteUserId,
      role: inviteRole,
    });
    if (error) {
      if (error.code === "23505") toast({ title: "Cet utilisateur est déjà membre" });
      else toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Membre ajouté" });
    setShowInvite(false);
    setInviteUserId("");
    // Refresh
    const { data } = await supabase.from("organization_members").select("id, user_id, role").eq("org_id", orgId);
    if (data) {
      const userIds = data.map(m => m.user_id);
      const { data: profiles } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
      const profileMap = new Map((profiles || []).map(p => [p.user_id, p]));
      setMembers(data.map(m => ({ ...m, profile: profileMap.get(m.user_id) })) as OrgMember[]);
    }
  };

  const removeMember = async (memberId: string) => {
    await supabase.from("organization_members").delete().eq("id", memberId);
    setMembers(m => m.filter(x => x.id !== memberId));
    toast({ title: "Membre retiré" });
  };

  if (loading) return <AppLayout><div className="space-y-4">{[1,2,3].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div></AppLayout>;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Mon centre</h1>
          <p className="text-muted-foreground">{orgName || "Configuration du centre de formation"}</p>
        </div>

        <Tabs defaultValue="members">
          <TabsList>
            <TabsTrigger value="members"><Users className="w-4 h-4 mr-1" />Membres</TabsTrigger>
            <TabsTrigger value="branding"><Palette className="w-4 h-4 mr-1" />Branding</TabsTrigger>
          </TabsList>

          <TabsContent value="members" className="space-y-4">
            <div className="flex justify-end">
              <Dialog open={showInvite} onOpenChange={setShowInvite}>
                <DialogTrigger asChild>
                  <Button size="sm"><Plus className="w-4 h-4 mr-1" />Ajouter membre</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Ajouter un membre</DialogTitle></DialogHeader>
                  <div className="space-y-4">
                    <div><Label>User ID</Label><Input value={inviteUserId} onChange={e => setInviteUserId(e.target.value)} placeholder="UUID de l'utilisateur" /></div>
                    <div><Label>Rôle</Label>
                      <Select value={inviteRole} onValueChange={setInviteRole}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.entries(roleLabels).filter(([k]) => k !== "org_owner").map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button onClick={inviteMember} className="w-full">Ajouter</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Membre</TableHead>
                    <TableHead>Rôle</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map(m => (
                    <TableRow key={m.id}>
                      <TableCell className="font-medium">{m.profile?.first_name} {m.profile?.last_name}</TableCell>
                      <TableCell><Badge variant="outline">{roleLabels[m.role] || m.role}</Badge></TableCell>
                      <TableCell>
                        {m.role !== "org_owner" && (
                          <Button size="sm" variant="ghost" onClick={() => removeMember(m.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="branding" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Palette className="w-5 h-5" />Personnalisation</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div><Label>Logo URL</Label><Input value={branding.logo_url || ""} onChange={e => setBranding(b => ({ ...b, logo_url: e.target.value }))} placeholder="https://..." /></div>
                <div><Label>Couleur principale</Label><Input type="color" value={branding.primary_color} onChange={e => setBranding(b => ({ ...b, primary_color: e.target.value }))} className="h-10 w-20" /></div>
                <div><Label>Nom expéditeur emails</Label><Input value={branding.email_from_name || ""} onChange={e => setBranding(b => ({ ...b, email_from_name: e.target.value }))} placeholder="Mon Centre" /></div>
                <div><Label>Footer email</Label><Input value={branding.footer_text || ""} onChange={e => setBranding(b => ({ ...b, footer_text: e.target.value }))} placeholder="© 2026 Mon Centre" /></div>
                <Button onClick={saveBranding}>Sauvegarder</Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
