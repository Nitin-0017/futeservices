import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandMark } from "@/components/layout/Sidebar";
import { ORGANISATIONS, SEED_USERS } from "@/data/seed";
import { formatRoleLabel } from "@/lib/utils";

/**
 * DEVELOPMENT-ONLY REFERENCE ROUTE (/dev/accounts)
 * Only registered inside App.tsx when import.meta.env.DEV is true.
 * Excluded from production bundles via conditional lazy import.
 * Never bypasses backend authentication — sign in on /login with your local
 * SEED_DEFAULT_PASSWORD from apps/api/.env.
 */
export function DevAccessPage() {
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
              Seeded development accounts
            </h1>
            <p className="text-[13.5px] leading-relaxed text-[#777D77]">
              Sign in on <code className="font-mono text-[12px] text-[#252D2B]">/login</code> using one of the emails below and the <code className="font-mono text-[12px] text-[#252D2B]">SEED_DEFAULT_PASSWORD</code> configured in your local <code className="font-mono text-[12px] text-[#252D2B]">apps/api/.env</code>.
            </p>
          </div>

          <div className="space-y-4">
            {ORGANISATIONS.map((org) => (
              <div key={org.id} className="space-y-1.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#949993]">
                  {org.name}
                </p>
                <div className="divide-y divide-[#DFE1DC] rounded-[8px] border border-[#DFE1DC] bg-[#F9F9F6]">
                  {SEED_USERS.filter((u) => u.organisationId === org.id).map(
                    (account) => (
                      <div
                        key={account.id}
                        className="flex items-center gap-2.5 px-3.5 py-2.5"
                      >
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
              <span>Go to sign in</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
