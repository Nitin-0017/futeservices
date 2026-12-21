import {
  ChevronsUpDown,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "@/context/AuthContext";
import { SEED_USERS, ORGANISATIONS } from "@/data/seed";
import { getNavForRole } from "@/lib/navigation";
import { cn, formatRoleLabel } from "@/lib/utils";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate?: () => void;
  isMobile?: boolean;
}

export function BrandMark() {
  return (
    <div
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-[#252D2B] text-[#F4F3EF]"
      aria-hidden="true"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="2" y="2" width="5" height="12" rx="1" stroke="currentColor" strokeWidth="1.4" />
        <rect x="9" y="2" width="5" height="6.5" rx="1" fill="#789581" />
        <rect x="9" y="10.5" width="5" height="3.5" rx="1" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      </svg>
    </div>
  );
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  onNavigate,
  isMobile = false,
}: SidebarProps) {
  const {
    user,
    organisation,
    signInAsSeedUser,
    signOut,
    pendingReviewCount,
    unreadNotificationCount,
  } = useAuth();

  if (!user || !organisation) return null;

  const navItems = getNavForRole(user.role);
  const primaryItems = navItems.filter((item) => item.section === "primary");
  const governanceItems = navItems.filter(
    (item) => item.section === "governance",
  );

  const getBadgeCount = (type?: "pending_reviews" | "unread_notifications") => {
    if (type === "pending_reviews") return pendingReviewCount;
    if (type === "unread_notifications") return unreadNotificationCount;
    return 0;
  };

  const renderNavLink = (item: (typeof navItems)[number]) => {
    const Icon = item.icon;
    const count = getBadgeCount(item.badgeType);
    const showLabel = !collapsed || isMobile;

    const linkContent = (
      <NavLink
        to={item.to}
        end={item.to === "/"}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            "group relative flex items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-[13.5px] font-medium transition-colors",
            isActive
              ? "bg-[#ECEBE6] text-[#252D2B]"
              : "text-[#5E6560] hover:bg-[#F4F3EF] hover:text-[#252D2B]",
            !showLabel && "justify-center px-0",
          )
        }
      >
        {({ isActive }) => (
          <>
            {isActive && showLabel && (
              <span
                className="absolute left-0 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-r-full bg-[#789581]"
                aria-hidden="true"
              />
            )}
            <Icon
              className={cn(
                "h-4 w-4 shrink-0 transition-colors",
                isActive ? "text-[#252D2B]" : "text-[#777D77] group-hover:text-[#252D2B]",
              )}
              strokeWidth={1.75}
            />
            {showLabel && (
              <span className="flex-1 truncate">{item.label}</span>
            )}
            {showLabel && count > 0 && (
              <span
                className={cn(
                  "tabular-nums rounded-[5px] px-1.5 py-0.5 text-[11px] font-medium leading-none",
                  item.badgeType === "pending_reviews"
                    ? "bg-[#F8F2E6] text-[#7F5B20]"
                    : "bg-[#EBF0EC] text-[#385141]",
                )}
              >
                {count}
              </span>
            )}
            {!showLabel && count > 0 && (
              <span
                className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#789581]"
                aria-hidden="true"
              />
            )}
          </>
        )}
      </NavLink>
    );

    if (!showLabel) {
      return (
        <Tooltip key={item.to} delayDuration={150}>
          <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
          <TooltipContent side="right">
            <span>{item.label}</span>
            {count > 0 && <span className="ml-1.5 opacity-75">({count})</span>}
          </TooltipContent>
        </Tooltip>
      );
    }

    return <div key={item.to}>{linkContent}</div>;
  };

  const showLabel = !collapsed || isMobile;

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-[#DFE1DC] bg-white transition-[width] duration-200 ease-out",
        isMobile ? "w-[264px]" : collapsed ? "w-[68px]" : "w-[252px]",
      )}
    >
      {/* Brand Header */}
      <div
        className={cn(
          "flex h-14 items-center border-b border-[#DFE1DC] px-4",
          !showLabel && "justify-center px-0",
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark />
          {showLabel && (
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-semibold leading-tight tracking-[-0.015em] text-[#252D2B]">
                Project Change Desk
              </p>
              <p className="truncate text-[11px] text-[#777D77]">
                Change Governance
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Organisation Scope Block */}
      {showLabel ? (
        <div className="mx-3 mt-3 rounded-[8px] border border-[#DFE1DC] bg-[#F9F9F6] px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.07em] text-[#777D77]">
            <ShieldCheck className="h-3 w-3 text-[#789581]" />
            <span>Isolated Tenant</span>
          </div>
          <p className="mt-1 truncate text-[13px] font-semibold text-[#252D2B]">
            {organisation.name}
          </p>
          <p className="truncate text-[11.5px] text-[#777D77]">
            {organisation.region}
          </p>
        </div>
      ) : (
        <div className="mt-3 flex justify-center">
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <div className="flex h-9 w-9 items-center justify-center rounded-[7px] border border-[#DFE1DC] bg-[#F9F9F6] text-[11px] font-semibold text-[#252D2B]">
                {organisation.code.slice(0, 2)}
              </div>
            </TooltipTrigger>
            <TooltipContent side="right">
              {organisation.name} ({organisation.region})
            </TooltipContent>
          </Tooltip>
        </div>
      )}

      {/* Navigation */}
      <nav
        aria-label="Primary workspace navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        <div className="space-y-0.5">
          {showLabel && (
            <p className="px-2.5 pb-1.5 text-[10.5px] font-medium uppercase tracking-[0.07em] text-[#949993]">
              Workspace
            </p>
          )}
          {primaryItems.map(renderNavLink)}
        </div>

        <div className="space-y-0.5">
          {showLabel && (
            <p className="px-2.5 pb-1.5 text-[10.5px] font-medium uppercase tracking-[0.07em] text-[#949993]">
              Governance
            </p>
          )}
          {governanceItems.map(renderNavLink)}
        </div>
      </nav>

      {/* Collapse Toggle (Desktop) */}
      {!isMobile && (
        <div className="border-t border-[#DFE1DC] px-3 py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[12.5px] font-medium text-[#777D77] transition-colors hover:bg-[#F4F3EF] hover:text-[#252D2B] cursor-pointer",
              collapsed && "justify-center px-0",
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Active User / Dev Account Switcher */}
      <div className="border-t border-[#DFE1DC] p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                "flex w-full items-center gap-2.5 rounded-[7px] p-1.5 text-left transition-colors hover:bg-[#F4F3EF] cursor-pointer",
                !showLabel && "justify-center",
              )}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#EBF0EC] text-[12px] font-semibold text-[#385141]">
                {user.initials}
              </span>
              {showLabel && (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-[#252D2B]">
                      {user.name}
                    </p>
                    <p className="truncate text-[11.5px] text-[#777D77]">
                      {formatRoleLabel(user.role)} · {user.department}
                    </p>
                  </div>
                  <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[#949993]" />
                </>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={isMobile ? "top" : "right"}
            align="end"
            className="w-64"
          >
            <DropdownMenuLabel>Preview session switcher</DropdownMenuLabel>
            <p className="px-2.5 pb-1.5 text-[11px] leading-snug text-[#777D77]">
              Development-only switcher to inspect role views and organisation isolation.
            </p>
            <DropdownMenuSeparator />
            {ORGANISATIONS.map((org) => (
              <div key={org.id}>
                <p className="px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#949993]">
                  {org.name}
                </p>
                {SEED_USERS.filter((u) => u.organisationId === org.id).map(
                  (seedUser) => {
                    const isCurrent = seedUser.id === user.id;
                    return (
                      <DropdownMenuItem
                        key={seedUser.id}
                        onSelect={() => {
                          signInAsSeedUser(seedUser.id);
                          onNavigate?.();
                        }}
                        className={cn(isCurrent && "bg-[#ECEBE6] font-medium")}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] bg-[#EBF0EC] text-[10.5px] font-semibold text-[#385141]">
                          {seedUser.initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] text-[#252D2B]">
                            {seedUser.name}
                          </p>
                          <p className="truncate text-[11px] text-[#777D77]">
                            {formatRoleLabel(seedUser.role)}
                          </p>
                        </div>
                        {isCurrent && (
                          <span className="text-[10.5px] font-medium text-[#385141]">
                            Active
                          </span>
                        )}
                      </DropdownMenuItem>
                    );
                  },
                )}
              </div>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={signOut}
              className="text-[#843B32] focus:bg-[#F7EAE8] focus:text-[#843B32]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}
