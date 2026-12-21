import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { LoginPage } from "@/pages/LoginPage";
import { ProjectDossierPage } from "@/pages/ProjectDossierPage";
import { ProjectOfficePage } from "@/pages/ProjectOfficePage";
import { ProjectsListPage } from "@/pages/ProjectsListPage";
import { ReviewDeskPage } from "@/pages/ReviewDeskPage";
import {
  ChangeIntelligencePage,
  DocumentsPage,
  NotificationsPage,
  OrganisationSettingsPage,
} from "@/pages/SecondaryPages";

const DevAccessPage = import.meta.env.DEV
  ? lazy(() =>
      import("@/pages/DevAccessPage").then((m) => ({
        default: m.DevAccessPage,
      })),
    )
  : null;

function SessionLoadingScreen() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#F4F3EF]">
      <div className="space-y-2 text-center">
        <p className="text-[13.5px] font-medium text-[#252D2B]">
          Verifying workspace session…
        </p>
        <p className="text-[12px] text-[#777D77]">
          Project Change Desk
        </p>
      </div>
    </div>
  );
}

function ProtectedRoutes() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  if (isLoadingAuth) {
    return <SessionLoadingScreen />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell />;
}

function PublicLoginRoute() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  if (isLoadingAuth) {
    return <SessionLoadingScreen />;
  }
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
            {import.meta.env.DEV && DevAccessPage && (
              <Route
                path="/dev/accounts"
                element={
                  <Suspense fallback={null}>
                    <DevAccessPage />
                  </Suspense>
                }
              />
            )}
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
