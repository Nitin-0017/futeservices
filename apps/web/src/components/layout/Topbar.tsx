import { Bell, Menu, Search, ShieldCheck } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useAuth } from "@/context/AuthContext";
import { formatRoleLabel, formatShortDate } from "@/lib/utils";

interface TopbarProps {
  onOpenMobileNav: () => void;
  onOpenCommand: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  "/": "Project Office",
  "/projects": "Projects",
  "/documents": "Documents & Versions",
  "/changes": "Change Intelligence",
  "/review-desk": "Review Desk",
  "/notifications": "Notifications",
  "/settings": "Organisation Settings",
};

export function Topbar({ onOpenMobileNav, onOpenCommand }: TopbarProps) {
  const {
    user,
    organisation,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    getProjectById,
  } = useAuth();
  const location = useLocation();

  if (!user || !organisation) return null;

  const projectMatch = location.pathname.match(/^\/projects\/([^/]+)/);
  const currentProject = projectMatch
    ? getProjectById(projectMatch[1])
    : undefined;

  const sectionLabel = currentProject
    ? currentProject.name
    : ROUTE_TITLES[location.pathname] ?? "Workspace";

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#DFE1DC] bg-[#F4F3EF]/90 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      {/* Left: Mobile trigger + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden"
        >
          <Menu className="h-4.5 w-4.5" />
        </Button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 min-w-0 text-[13px]">
          <Link
            to="/"
            className="hidden sm:inline truncate text-[#777D77] hover:text-[#252D2B] transition-colors"
          >
            {organisation.name}
          </Link>
          <span className="hidden sm:inline text-[#C9CCC6]">/</span>
          {currentProject && (
            <>
              <Link
                to="/projects"
                className="hidden md:inline text-[#777D77] hover:text-[#252D2B] transition-colors"
              >
                Projects
              </Link>
              <span className="hidden md:inline text-[#C9CCC6]">/</span>
            </>
          )}
          <span className="truncate font-medium text-[#252D2B]">
            {sectionLabel}
          </span>
        </nav>
      </div>

      {/* Right: Command search + Role chip + Notifications */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenCommand}
          className="flex h-8 items-center gap-2 rounded-[7px] border border-[#DFE1DC] bg-white px-2.5 text-[12.5px] text-[#777D77] transition-colors hover:border-[#C9CCC6] hover:text-[#252D2B] cursor-pointer"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Jump to project or page…</span>
          <kbd className="hidden sm:inline-flex items-center rounded-[4px] border border-[#DFE1DC] bg-[#F9F9F6] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#777D77]">
            ⌘K
          </kbd>
        </button>

        <span className="hidden xl:inline-flex items-center gap-1.5 rounded-[6px] border border-[#DFE1DC] bg-white px-2.5 py-1 text-[12px] font-medium text-[#5E6560]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#789581]" />
          <span>{formatRoleLabel(user.role)} view</span>
        </span>

        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label="Open notifications"
              className="relative"
            >
              <Bell className="h-4 w-4 text-[#5E6560]" strokeWidth={1.75} />
              {unreadNotificationCount > 0 && (
                <span
                  className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#789581] ring-2 ring-white"
                  aria-label={`${unreadNotificationCount} unread`}
                />
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[340px]">
            <div className="flex items-center justify-between border-b border-[#DFE1DC] px-4 py-3">
              <div>
                <p className="text-[13px] font-semibold text-[#252D2B]">
                  Notifications
                </p>
                <p className="text-[11.5px] text-[#777D77]">
                  {unreadNotificationCount > 0
                    ? `${unreadNotificationCount} unread for ${formatRoleLabel(user.role)}`
                    : "All caught up"}
                </p>
              </div>
              {unreadNotificationCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="text-[12px] font-medium text-[#385141] hover:underline cursor-pointer"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-[300px] divide-y divide-[#DFE1DC] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-[13px] text-[#777D77]">
                  No notifications for your role yet.
                </p>
              ) : (
                notifications.map((item) => (
                  <Link
                    key={item.id}
                    to={item.href}
                    onClick={() => markNotificationRead(item.id)}
                    className="block px-4 py-3 transition-colors hover:bg-[#F9F9F6]"
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                          item.read ? "bg-transparent" : "bg-[#789581]"
                        }`}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-[13px] font-medium leading-snug text-[#252D2B]">
                          {item.title}
                        </p>
                        <p className="text-[12px] leading-relaxed text-[#777D77]">
                          {item.body}
                        </p>
                        <p className="pt-0.5 text-[11px] tabular-nums text-[#949993]">
                          {formatShortDate(item.createdAt)}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </div>
            <div className="border-t border-[#DFE1DC] px-4 py-2.5 text-center">
              <Link
                to="/notifications"
                className="text-[12.5px] font-medium text-[#385141] hover:underline"
              >
                Open notification feed
              </Link>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  );
}
