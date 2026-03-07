import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

type AppRole = "apprenant" | "formateur" | "admin" | "super_admin";

interface OrgInfo {
  id: string;
  name: string;
  slug: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  loading: boolean;
  orgId: string | null;
  orgName: string | null;
  orgRole: string | null;
  orgs: OrgInfo[];
  switchOrg: (orgId: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string, firstName: string, lastName: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [orgs, setOrgs] = useState<OrgInfo[]>([]);
  const [currentOrgId, setCurrentOrgId] = useState<string | null>(null);
  const [currentOrgName, setCurrentOrgName] = useState<string | null>(null);
  const [currentOrgRole, setCurrentOrgRole] = useState<string | null>(null);

  const fetchRole = async (userId: string) => {
    const { data: roleData, error: roleError } = await supabase.rpc("get_user_role", {
      _user_id: userId,
    });

    if (!roleError && roleData) {
      setRole(roleData as AppRole);
      return;
    }

    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();

    setRole((data?.role as AppRole) ?? null);
  };

  const fetchOrgs = async (userId: string) => {
    const { data } = await supabase
      .from("organization_members")
      .select("org_id, role, organizations(id, name, slug)")
      .eq("user_id", userId);

    if (data && data.length > 0) {
      const orgList: OrgInfo[] = data.map((m: any) => ({
        id: m.org_id,
        name: m.organizations?.name || "",
        slug: m.organizations?.slug || "",
        role: m.role,
      }));
      setOrgs(orgList);

      // Try to load server-side active org context
      const { data: ctx } = await supabase
        .from("user_org_context")
        .select("active_org_id")
        .eq("user_id", userId)
        .maybeSingle();

      const serverOrgId = ctx?.active_org_id;
      const validServer = orgList.find(o => o.id === serverOrgId);

      if (validServer) {
        setCurrentOrgId(validServer.id);
        setCurrentOrgName(validServer.name);
        setCurrentOrgRole(validServer.role);
      } else {
        // Fallback: first org, and set it server-side
        const first = orgList[0];
        setCurrentOrgId(first.id);
        setCurrentOrgName(first.name);
        setCurrentOrgRole(first.role);
        // Set server-side context silently
        supabase.rpc("set_active_org", { _org_id: first.id }).then(() => {});
      }
    }
  };

  useEffect(() => {
    let isMounted = true;

    const timeout = setTimeout(() => {
      if (isMounted) setLoading(false);
    }, 5000);

    const applySession = async (currentSession: Session | null) => {
      if (!isMounted) return;

      setSession(currentSession);
      setUser(currentSession?.user ?? null);

      if (!currentSession?.user) {
        setRole(null);
        setOrgs([]);
        setCurrentOrgId(null);
        setCurrentOrgName(null);
        setCurrentOrgRole(null);
        setLoading(false);
        return;
      }

      await Promise.all([
        fetchRole(currentSession.user.id),
        fetchOrgs(currentSession.user.id),
      ]);
      if (isMounted) setLoading(false);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, currentSession) => {
      // Handle token refresh failures gracefully
      if (event === "TOKEN_REFRESHED" && !currentSession) {
        // Token refresh failed — force sign out
        void supabase.auth.signOut().then(() => {
          if (isMounted) {
            setUser(null);
            setSession(null);
            setRole(null);
            setOrgs([]);
            setCurrentOrgId(null);
            setCurrentOrgName(null);
            setCurrentOrgRole(null);
            setLoading(false);
          }
        });
        return;
      }
      setTimeout(() => {
        void applySession(currentSession);
      }, 0);
    });

    void supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error) {
        console.warn("Session retrieval failed:", error.message);
        // Force clean state on auth errors (e.g. invalid refresh token)
        if (isMounted) {
          setUser(null);
          setSession(null);
          setRole(null);
          setLoading(false);
        }
        return;
      }
      void applySession(session);
    });

    return () => {
      isMounted = false;
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, []);

  const switchOrg = async (orgId: string) => {
    const valid = orgs.find(o => o.id === orgId);
    if (!valid) return;

    // Server-side switch via RPC
    const { data, error } = await supabase.rpc("set_active_org", { _org_id: orgId });

    if (error) {
      console.error("Failed to switch org:", error.message);
      return;
    }

    const result = data as any;
    setCurrentOrgId(result.active_org_id || orgId);
    setCurrentOrgName(result.org_name || valid.name);
    setCurrentOrgRole(result.role || valid.role);
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signUp = async (email: string, password: string, firstName: string, lastName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { first_name: firstName, last_name: lastName },
        emailRedirectTo: window.location.origin,
      },
    });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setRole(null);
    setOrgs([]);
    setCurrentOrgId(null);
    setCurrentOrgName(null);
    setCurrentOrgRole(null);
  };

  return (
    <AuthContext.Provider value={{
      user, session, role, loading,
      orgId: currentOrgId,
      orgName: currentOrgName,
      orgRole: currentOrgRole,
      orgs,
      switchOrg,
      signIn, signUp, signOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
