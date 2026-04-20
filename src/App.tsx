import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import ProtectedRoute from "@/components/ProtectedRoute";
import Index from "./pages/Index";
import AuthPage from "./pages/AuthPage";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";

// Apprenant pages
import ApprenantDashboard from "./pages/apprenant/Dashboard";

import ApprenantModules from "./pages/apprenant/Modules";
import ApprenantModulePlayer from "./pages/apprenant/ModulePlayer";
import ApprenantExercices from "./pages/apprenant/Exercices";
import ApprenantExamens from "./pages/apprenant/Examens";
import ApprenantProfil from "./pages/apprenant/Profil";
import ApprenantQuiz from "./pages/apprenant/Quiz";
import ApprenantErreurs from "./pages/apprenant/Erreurs";
import ApprenantFlashcards from "./pages/apprenant/Flashcards";
import ApprenantNotifications from "./pages/apprenant/Notifications";
import ApprenantNotifPrefs from "./pages/apprenant/NotificationPreferences";
import ApprenantBadges from "./pages/apprenant/Badges";
import ApprenantChoisirFormation from "./pages/apprenant/ChoisirFormation";
import EnrollmentGuard from "@/components/EnrollmentGuard";

// Formateur pages
import FormateurDashboard from "./pages/formateur/Dashboard";
import FormateurApprenants from "./pages/formateur/Apprenants";
import FormateurCorrections from "./pages/formateur/Corrections";

// Admin pages
import AdminDashboard from "./pages/admin/Dashboard";
import AdminUtilisateurs from "./pages/admin/Utilisateurs";
import AdminApprenantProfile from "./pages/admin/ApprenantProfile";

import AdminStats from "./pages/admin/Stats";
import AdminPromotions from "./pages/admin/Promotions";
import AdminConfiguration from "./pages/admin/Configuration";
import AdminSecurite from "./pages/admin/Securite";
import AdminNotifications from "./pages/admin/Notifications";
import AdminStudio from "./pages/admin/Studio";
import AdminPositionnement from "./pages/admin/Positionnement";
import AdminDocuments from "./pages/admin/Documents";
import ApprenantPositionnement from "./pages/apprenant/Positionnement";
import ApprenantDocuments from "./pages/apprenant/Documents";
import ApprenantPlanning from "./pages/apprenant/Planning";
import ApprenantEvaluations from "./pages/apprenant/Evaluations";
import ApprenantCertificats from "./pages/apprenant/Certificats";

// Admin extra pages
import AdminSessions from "./pages/admin/Sessions";
import AdminAttendance from "./pages/admin/Attendance";
import AdminEvaluations from "./pages/admin/Evaluations";
import AdminCentre from "./pages/admin/Centre";
import AdminProspects from "./pages/admin/Prospects";
import AdminProspectDetail from "./pages/admin/ProspectDetail";
import AdminLessons from "./pages/admin/Lessons";
import AdminModules from "./pages/admin/Modules";
import AdminImport from "./pages/admin/Import";
import AdminResultats from "./pages/admin/Resultats";
import AdminCertificats from "./pages/admin/Certificats";
import AdminEtatPlateforme from "./pages/admin/EtatPlateforme";

// Platform pages
import PlatformOrganizations from "./pages/platform/Organizations";
import PlatformPacks from "./pages/platform/Packs";
import PlatformOps from "./pages/platform/Ops";

// Public pages
import AcceptInvite from "./pages/invite/AcceptInvite";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/invite/accept" element={<AcceptInvite />} />

            {/* Apprenant routes */}
            <Route element={<ProtectedRoute allowedRoles={["apprenant"]} />}>
              <Route element={<EnrollmentGuard />}>
                <Route path="/apprenant" element={<ApprenantDashboard />} />
                <Route path="/apprenant/cours" element={<Navigate to="/apprenant/modules" replace />} />  {/* legacy redirect kept for bookmarks */}
                <Route path="/apprenant/modules" element={<ApprenantModules />} />
                <Route path="/apprenant/modules/:moduleId" element={<ApprenantModulePlayer />} />
                <Route path="/apprenant/exercices" element={<ApprenantExercices />} />
                <Route path="/apprenant/examens" element={<ApprenantExamens />} />
                <Route path="/apprenant/profil" element={<ApprenantProfil />} />
                <Route path="/apprenant/quiz" element={<ApprenantQuiz />} />
                <Route path="/apprenant/erreurs" element={<ApprenantErreurs />} />
                <Route path="/apprenant/flashcards" element={<ApprenantFlashcards />} />
                <Route path="/apprenant/notifications" element={<ApprenantNotifications />} />
                <Route path="/apprenant/notifications/preferences" element={<ApprenantNotifPrefs />} />
                <Route path="/apprenant/badges" element={<ApprenantBadges />} />
                <Route path="/apprenant/positionnement" element={<ApprenantPositionnement />} />
                <Route path="/apprenant/documents" element={<ApprenantDocuments />} />
                <Route path="/apprenant/planning" element={<ApprenantPlanning />} />
                <Route path="/apprenant/evaluations" element={<ApprenantEvaluations />} />
                <Route path="/apprenant/certificats" element={<ApprenantCertificats />} />
                <Route path="/apprenant/choisir-formation" element={<ApprenantChoisirFormation />} />
              </Route>
            </Route>

            {/* Formateur routes */}
            <Route element={<ProtectedRoute allowedRoles={["formateur"]} />}>
              <Route path="/formateur" element={<FormateurDashboard />} />
              <Route path="/formateur/apprenants" element={<FormateurApprenants />} />
              <Route path="/formateur/corrections" element={<FormateurCorrections />} />
            </Route>

            {/* Admin routes */}
            <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/utilisateurs" element={<AdminUtilisateurs />} />
              <Route path="/admin/utilisateurs/:userId" element={<AdminApprenantProfile />} />
              <Route path="/admin/cours" element={<Navigate to="/admin/modules" replace />} />  {/* legacy redirect */}
              <Route path="/admin/stats" element={<AdminStats />} />
              <Route path="/admin/promotions" element={<AdminPromotions />} />
              <Route path="/admin/configuration" element={<AdminConfiguration />} />
              <Route path="/admin/securite" element={<AdminSecurite />} />
              <Route path="/admin/notifications" element={<AdminNotifications />} />
              <Route path="/admin/studio" element={<AdminStudio />} />
              <Route path="/admin/positionnement" element={<AdminPositionnement />} />
              <Route path="/admin/documents" element={<AdminDocuments />} />
              <Route path="/admin/sessions" element={<AdminSessions />} />
              <Route path="/admin/emargement" element={<AdminAttendance />} />
              <Route path="/admin/evaluations" element={<AdminEvaluations />} />
              <Route path="/admin/centre" element={<AdminCentre />} />
              <Route path="/admin/prospects" element={<AdminProspects />} />
              <Route path="/admin/prospects/:id" element={<AdminProspectDetail />} />
              <Route path="/admin/lecons" element={<AdminLessons />} />
              <Route path="/admin/modules" element={<AdminModules />} />
              <Route path="/admin/import" element={<AdminImport />} />
              <Route path="/admin/resultats" element={<AdminResultats />} />
              <Route path="/admin/certificats" element={<AdminCertificats />} />
              <Route path="/admin/etat-plateforme" element={<AdminEtatPlateforme />} />
            </Route>

            {/* Platform super_admin routes */}
            <Route element={<ProtectedRoute allowedRoles={["super_admin"]} />}>
              <Route path="/platform/orgs" element={<PlatformOrganizations />} />
              <Route path="/platform/packs" element={<PlatformPacks />} />
              <Route path="/platform/ops" element={<PlatformOps />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
