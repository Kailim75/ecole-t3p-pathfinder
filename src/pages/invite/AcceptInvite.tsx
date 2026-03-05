import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";

export default function AcceptInvite() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<"loading" | "success" | "error" | "need_login">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (authLoading) return;

    if (!token) {
      setStatus("error");
      setMessage("Lien d'invitation invalide.");
      return;
    }

    if (!user) {
      setStatus("need_login");
      return;
    }

    // Hash the token client-side to match
    const accept = async () => {
      try {
        const encoder = new TextEncoder();
        const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(token));
        const tokenHash = Array.from(new Uint8Array(hashBuffer))
          .map(b => b.toString(16).padStart(2, "0")).join("");

        const { data, error } = await supabase.rpc("accept_org_invite", {
          _token_hash: tokenHash,
        });

        if (error) {
          setStatus("error");
          setMessage(error.message || "Invitation invalide ou expirée.");
          return;
        }

        setStatus("success");
        setMessage("Vous avez rejoint le centre avec succès !");

        // Redirect after delay
        setTimeout(() => {
          navigate("/admin", { replace: true });
        }, 2000);
      } catch (err: any) {
        setStatus("error");
        setMessage(err.message || "Erreur inattendue.");
      }
    };

    accept();
  }, [user, authLoading, token]);

  const handleLogin = () => {
    // Store token in sessionStorage for post-login acceptance
    if (token) sessionStorage.setItem("pending_invite_token", token);
    navigate("/auth");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="text-center">Invitation</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          {status === "loading" && (
            <>
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-muted-foreground">Traitement de votre invitation...</p>
            </>
          )}
          {status === "success" && (
            <>
              <CheckCircle2 className="w-12 h-12 text-green-500" />
              <p className="text-center font-medium">{message}</p>
              <p className="text-sm text-muted-foreground">Redirection en cours...</p>
            </>
          )}
          {status === "error" && (
            <>
              <XCircle className="w-12 h-12 text-destructive" />
              <p className="text-center font-medium">{message}</p>
              <Button onClick={() => navigate("/")} variant="outline">Retour à l'accueil</Button>
            </>
          )}
          {status === "need_login" && (
            <>
              <p className="text-center text-muted-foreground">
                Veuillez vous connecter ou créer un compte pour accepter cette invitation.
              </p>
              <Button onClick={handleLogin} className="w-full">Se connecter</Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
