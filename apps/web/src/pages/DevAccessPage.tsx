import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { BrandMark } from "@/components/layout/Sidebar";
import { useAuth } from "@/context/AuthContext";
import { ORGANISATIONS, SEED_USERS } from "@/data/seed";
import { formatRoleLabel } from "@/lib/utils";

/**
 * DEVELOPMENT-ONLY ROUTE (/dev/accounts)
 * Only registered inside App.tsx when import.meta.env.DEV is true.
 * Excluded from production bundles via conditional lazy import.
 */
export function DevAccessPage() {
  const { signInAsSeedUser } = useAuth();
  const navigate = useNavigate();

  const handleSelect = (userId: string) => {
    signInAsSeedUser(userId);
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-screen w-full bg-[#F4F3EF] px-6 py-12">
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="text-[14px] font-semibold tracking-[-0.015em] text-[#252D2B]">
              Project Change Desk
            </span>
          </div>
          <span className="rounded-[5px] border border-[#E5D4B3] bg-[#F8F2E6] px-2 py-0.5 text-[11px] font-medium text-[#7F5B20]">
            Development only
          </span>
        </div>

        <div className="rounded-[10px] border border-[#DFE1DC] bg-white p-6 shadow-sheet space-y-5">
          <div className="space-y-1.5">
            <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#252D2B]">
              Development account switcher
            </h1>
            <p className="text-[13.5px] leading-relaxed text-[#777D77]">
              This route is active only in local development (<code className="font-mono text-[12px] text-[#252D2B]">import.meta.env.DEV</code>) and is excluded from production builds.
            </p>
          </div>

          <div className="space-y-4">
            {ORGANISATIONS.map((org) => (
              <div key={org.id} className="space-y-1.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#949993]">
                  {org.name}
                </p>
                <div className="space-y-1.5">
                  {SEED_USERS.filter((u) => u.organisationId === org.id).map(
                    (account) => (
                      <button
                        key={account.id}
                        type="button"
                        onClick={() => handleSelect(account.id)}
                        className="group flex w-full items-center justify-between gap-3 rounded-[8px] border border-[#DFE1DC] bg-[#F9F9F6] px-3.5 py-2.5 text-left transition-colors hover:border-[#789581] hover:bg-white cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-[#EBF0EC] text-[11px] font-semibold text-[#385141]">
                            {account.initials}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-[#252D2B]">
                              {account.name}
                              <span className="ml-1.5 font-normal text-[#777D77]">
                                · {formatRoleLabel(account.role)}
                              </span>
                            </p>
                            <p className="truncate font-mono text-[11px] text-[#777D77]">
                              {account.email}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#949993] transition-transform group-hover:translate-x-0.5 group-hover:text-[#252D2B]" />
                      </button>
                    ),
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-[#DFE1DC] pt-4">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#5E6560] hover:text-[#252D2B]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to sign in</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
