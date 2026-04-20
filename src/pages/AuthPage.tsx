import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Car, GraduationCap, ShieldAlert, Clock } from "lucide-react";
import PasswordStrengthIndicator from "@/components/PasswordStrengthIndicator";
import {
  validatePassword,
  mapAuthError,
  checkRateLimit,
  recordAuthAttempt,
} from "@/lib/auth-security";

function ForgotPasswordLink() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const handleReset = async () => {
    if (!email) return;
    setSending(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setSending(false);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Email envoyé", description: "Vérifiez votre boîte de réception pour réinitialiser votre mot de passe." });
      setOpen(false);
    }
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm text-muted-foreground hover:text-primary underline w-full text-center mt-2">
        Mot de passe oublié ?
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-3 p-3 border rounded-md bg-muted/30">
      <p className="text-sm text-muted-foreground">Entrez votre email pour recevoir un lien de réinitialisation.</p>
      <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="votre@email.fr" />
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)} className="flex-1">Annuler</Button>
        <Button type="button" size="sm" onClick={handleReset} disabled={sending || !email} className="flex-1">
          {sending ? "Envoi..." : "Envoyer"}
        </Button>
      </div>
    </div>
  );
}

export default function AuthPage() {
  const navigate = useNavigate();
  const { user, role, loading, signIn, signUp } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Detect recovery flow and redirect to /reset-password
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes("type=recovery")) {
      navigate("/reset-password" + hash, { replace: true });
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        navigate("/reset-password", { replace: true });
      }
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  // Login form
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Signup form
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [signupError, setSignupError] = useState("");

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (user && role) {
    // Check for pending invite token
    const pendingToken = sessionStorage.getItem("pending_invite_token");
    if (pendingToken) {
      sessionStorage.removeItem("pending_invite_token");
      return <Navigate to={`/invite/accept?token=${pendingToken}`} replace />;
    }

    const routes: Record<string, string> = {
      apprenant: "/apprenant",
      formateur: "/formateur",
      admin: "/admin",
      super_admin: "/admin",
    };
    return <Navigate to={routes[role] || "/"} replace />;
  }

  const enforceRateLimit = (): boolean => {
    const { allowed, remainingSeconds } = checkRateLimit();
    if (!allowed) {
      setCooldown(remainingSeconds);
      toast({
        title: "Trop de tentatives",
        description: `Veuillez patienter ${remainingSeconds}s avant de réessayer.`,
        variant: "destructive",
      });
      return false;
    }
    return true;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enforceRateLimit()) return;
    setIsLoading(true);

    try {
      const { error } = await signIn(loginEmail, loginPassword);
      if (error) {
        recordAuthAttempt(false);
        const { remainingSeconds } = checkRateLimit();
        if (remainingSeconds > 0) setCooldown(remainingSeconds);
        toast({
          title: "Erreur de connexion",
          description: mapAuthError(error.message),
          variant: "destructive",
        });
      } else {
        recordAuthAttempt(true);
      }
    } catch {
      recordAuthAttempt(false);
      toast({
        title: "Erreur de connexion",
        description: "Une erreur inattendue est survenue.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError("");

    // Client-side password validation
    const validation = validatePassword(signupPassword);
    if (!validation.valid) {
      setSignupError(validation.errors.join(". "));
      return;
    }

    if (!enforceRateLimit()) return;
    setIsLoading(true);

    try {
      const { error } = await signUp(signupEmail, signupPassword, firstName, lastName);
      if (error) {
        recordAuthAttempt(false);
        const { remainingSeconds } = checkRateLimit();
        if (remainingSeconds > 0) setCooldown(remainingSeconds);
        toast({
          title: "Erreur d'inscription",
          description: mapAuthError(error.message),
          variant: "destructive",
        });
      } else {
        recordAuthAttempt(true);
        toast({
          title: "Inscription réussie",
          description: "Vérifiez votre email pour confirmer votre compte.",
        });
      }
    } catch {
      recordAuthAttempt(false);
      toast({
        title: "Erreur d'inscription",
        description: "Une erreur inattendue est survenue.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isDisabled = isLoading || cooldown > 0;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md animate-fade-in">
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center">
              <Car className="w-7 h-7 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Ecole T3P</h1>
          </div>
          <p className="text-muted-foreground text-sm flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4" />
            Taxi · VTC · VMDTR
          </p>
        </div>

        <Card>
          <Tabs defaultValue="login">
            <CardHeader className="pb-4">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Connexion</TabsTrigger>
                <TabsTrigger value="signup">Inscription</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              {cooldown > 0 && (
                <Alert variant="destructive" className="mb-4">
                  <Clock className="w-4 h-4" />
                  <AlertDescription>
                    Trop de tentatives. Réessayez dans {cooldown}s.
                  </AlertDescription>
                </Alert>
              )}

              <TabsContent value="login" className="mt-0">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-email">Email</Label>
                    <Input
                      id="login-email"
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="votre@email.fr"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="login-password">Mot de passe</Label>
                    <Input
                      id="login-password"
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={isDisabled}>
                    {cooldown > 0
                      ? `Patientez ${cooldown}s`
                      : isLoading
                      ? "Connexion..."
                      : "Se connecter"}
                  </Button>
                  <ForgotPasswordLink />
                </form>
              </TabsContent>

              <TabsContent value="signup" className="mt-0">
                <form onSubmit={handleSignup} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="first-name">Prénom</Label>
                      <Input
                        id="first-name"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Jean"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="last-name">Nom</Label>
                      <Input
                        id="last-name"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Dupont"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="votre@email.fr"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Mot de passe</Label>
                    <Input
                      id="signup-password"
                      type="password"
                      value={signupPassword}
                      onChange={(e) => {
                        setSignupPassword(e.target.value);
                        setSignupError("");
                      }}
                      placeholder="Min. 12 caractères"
                      required
                    />
                    <PasswordStrengthIndicator password={signupPassword} />
                  </div>

                  {signupError && (
                    <Alert variant="destructive">
                      <ShieldAlert className="w-4 h-4" />
                      <AlertDescription>{signupError}</AlertDescription>
                    </Alert>
                  )}

                  <Button type="submit" className="w-full" disabled={isDisabled}>
                    {cooldown > 0
                      ? `Patientez ${cooldown}s`
                      : isLoading
                      ? "Inscription..."
                      : "S'inscrire"}
                  </Button>
                </form>
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
