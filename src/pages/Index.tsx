import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

const Index = () => {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;

  const routes: Record<string, string> = {
    apprenant: "/apprenant",
    formateur: "/formateur",
    admin: "/admin",
    super_admin: "/admin",
  };

  return <Navigate to={role ? routes[role] : "/auth"} replace />;
};

export default Index;
