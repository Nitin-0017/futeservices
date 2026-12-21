import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { LoginPage } from "@/pages/LoginPage";
import { ProjectDossierPage } from "@/pages/ProjectDossierPage";
import { ProjectOfficePage } from "@/pages/ProjectOfficePage";
import { ProjectsListPage } from "@/pages/ProjectsListPage";
import {
  ChangeIntelligencePage,
  DocumentsPage,
  NotificationsPage,
  OrganisationSettingsPage,
  ReviewDeskPage,
} from "@/pages/SecondaryPages";

function ProtectedRoutes() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell />;
}

function PublicLoginRoute() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return <LoginPage />;
}

export function App() {
  return (
    <TooltipProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<PublicLoginRoute />} />
            <Route element={<ProtectedRoutes />}>
              <Route index element={<ProjectOfficePage />} />
              <Route path="/projects" element={<ProjectsListPage />} />
              <Route
                path="/projects/:projectId"
                element={<ProjectDossierPage />}
              />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/changes" element={<ChangeIntelligencePage />} />
              <Route path="/review-desk" element={<ReviewDeskPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route
                path="/settings"
                element={<OrganisationSettingsPage />}
              />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  );
}

export default App;
