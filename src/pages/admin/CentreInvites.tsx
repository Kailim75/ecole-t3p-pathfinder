import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, RefreshCw, Trash2, Mail } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface Invite {
  id: string;
  email: string;
  role: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

const roleLabels: Record<string, string> = {
  org_admin: "Admin centre",
  org_trainer: "Formateur",
  org_staff: "Staff",
  org_learner: "Apprenant",
};

export default function CentreInvites() {
  const { orgId, user } = useAuth();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("org_learner");
  const [sending, setSending] = useState(false);

  const fetchInvites = async () => {
    if (!orgId) return;
    setLoading(true);
    const { data } = await supabase
      .from("org_invites")
      .select("id, email, role, expires_at, accepted_at, created_at")
      .eq("org_id", orgId)
      .order("created_at", { ascending: false });
    if (data) setInvites(data as Invite[]);
    setLoading(false);
  };

  useEffect(() => { fetchInvites(); }, [orgId]);

  const sendInvite = async () => {
    if (!orgId || !email) return;
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-org-invite", {
        body: { org_id: orgId, email, role },
      });
      if (error) throw error;
      if (data?.error) {
        toast({ title: "Erreur", description: data.error, variant: "destructive" });
      } else {
        toast({ title: "Invitation envoyée", description: `Email envoyé à ${email}` });
        setShowInvite(false);
        setEmail("");
        fetchInvites();
      }
    } catch (err: any) {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    }
    setSending(false);
  };

  const deleteInvite = async (id: string) => {
    await supabase.from("org_invites").delete().eq("id", id);
    toast({ title: "Invitation annulée" });
    setInvites(inv => inv.filter(i => i.id !== id));
  };

  const resendInvite = async (invite: Invite) => {
    // Delete old, create new
    await supabase.from("org_invites").delete().eq("id", invite.id);
    setSending(true);
    const { data, error } = await supabase.functions.invoke("send-org-invite", {
      body: { org_id: orgId, email: invite.email, role: invite.role },
    });
    if (!error && !data?.error) {
      toast({ title: "Invitation renvoyée" });
      fetchInvites();
    }
    setSending(false);
  };

  if (loading) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-12 w-full" />)}</div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={showInvite} onOpenChange={setShowInvite}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="w-4 h-4 mr-1" />Inviter</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Inviter un membre</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Email</Label>
                <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nom@email.com" />
              </div>
              <div>
                <Label>Rôle</Label>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(roleLabels).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={sendInvite} disabled={sending || !email} className="w-full">
                {sending ? "Envoi..." : "Envoyer l'invitation"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {invites.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">
          <Mail className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p>Aucune invitation envoyée</p>
        </Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Rôle</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Envoyée le</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invites.map(inv => {
                const expired = new Date(inv.expires_at) < new Date();
                const accepted = !!inv.accepted_at;
                return (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium">{inv.email}</TableCell>
                    <TableCell><Badge variant="outline">{roleLabels[inv.role] || inv.role}</Badge></TableCell>
                    <TableCell>
                      {accepted ? (
                        <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Acceptée</Badge>
                      ) : expired ? (
                        <Badge variant="destructive">Expirée</Badge>
                      ) : (
                        <Badge variant="secondary">En attente</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">{format(new Date(inv.created_at), "dd/MM/yyyy HH:mm", { locale: fr })}</TableCell>
                    <TableCell className="flex gap-1">
                      {!accepted && (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => resendInvite(inv)} title="Renvoyer">
                            <RefreshCw className="w-4 h-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => deleteInvite(inv.id)} title="Annuler">
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
