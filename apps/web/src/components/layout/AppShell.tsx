import { useState } from "react";
import { AlertCircle, RefreshCw, X } from "lucide-react";
import { Outlet } from "react-router-dom";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";

export function AppShell() {
  const { dataError, isLoadingData, refreshWorkspace } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F4F3EF]">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block h-full shrink-0">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />
      </div>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 bg-[#252D2B]/35 cursor-pointer"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 h-full shadow-overlay">
            <Sidebar
              collapsed={false}
              isMobile
              onToggleCollapse={() => {}}
              onNavigate={() => setMobileNavOpen(false)}
            />
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-3 rounded-[6px] p-1.5 text-[#777D77] hover:bg-[#ECEBE6] hover:text-[#252D2B] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col h-full overflow-hidden">
        <Topbar
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenCommand={() => setCommandOpen(true)}
        />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1160px] px-4 py-7 sm:px-6 lg:px-10 lg:py-9 space-y-6">
            {dataError && (
              <div
                role="alert"
                className="flex flex-col gap-3 rounded-[8px] border border-[#E2C3BE] bg-[#F7EAE8] px-4 py-3 text-[13px] text-[#843B32] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{dataError}</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void refreshWorkspace()}
                  disabled={isLoadingData}
                  className="shrink-0 bg-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </Button>
              </div>
            )}
            <Outlet />
          </div>
        </main>
      </div>

      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  );
}
