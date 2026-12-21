import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Building2, LockKeyhole, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { BrandMark } from "@/components/layout/Sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { ORGANISATIONS, SEED_USERS } from "@/data/seed";
import { formatRoleLabel } from "@/lib/utils";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid work email address."),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters (mocked in Phase 1)."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { signInByEmail, signInAsSeedUser } = useAuth();
  const navigate = useNavigate();
  const [authError, setAuthError] = useState<string | null>(null);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = (values: LoginFormValues) => {
    setAuthError(null);
    const result = signInByEmail(values.email);
    if (!result.ok) {
      setAuthError(result.error ?? "Unable to sign in.");
      return;
    }
    navigate("/", { replace: true });
  };

  const handleSeedSelect = (userId: string) => {
    setAuthError(null);
    signInAsSeedUser(userId);
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-screen w-full bg-[#F4F3EF] lg:grid lg:grid-cols-[1.08fr_0.92fr]">
      {/* Left Architectural Editorial Column */}
      <div className="hidden lg:flex flex-col justify-between border-r border-[#DFE1DC] bg-[#F4F3EF] px-14 py-12 xl:px-20">
        <div className="flex items-center gap-3">
          <BrandMark />
          <div>
            <p className="text-[14px] font-semibold leading-tight tracking-[-0.015em] text-[#252D2B]">
              Project Change Desk
            </p>
            <p className="text-[11.5px] text-[#777D77]">
              Document Change Intelligence
            </p>
          </div>
        </div>

        <div className="max-w-lg space-y-8">
          <div className="space-y-4">
            <p className="text-[11.5px] font-medium uppercase tracking-[0.09em] text-[#789581]">
              Real-Estate Change Governance
            </p>
            <h1 className="text-[36px] font-semibold leading-[1.14] tracking-[-0.03em] text-[#252D2B]">
              Every brief revision, inspected and governed before it reaches market.
            </h1>
            <p className="text-[15px] leading-[1.65] text-[#5E6560]">
              Replace scattered PDF markups and informal sign-offs with a single editorial record linking revised specifications, source evidence, departmental impact, and formal approval decisions.
            </p>
          </div>

          {/* Restrained Architectural Spec Sheet Preview */}
          <div className="rounded-[10px] border border-[#DFE1DC] bg-white p-5 shadow-sheet">
            <div className="flex items-center justify-between border-b border-[#DFE1DC] pb-3">
              <div className="flex items-center gap-2 text-[12px] font-medium text-[#252D2B]">
                <Building2 className="h-3.5 w-3.5 text-[#789581]" />
                <span>Sample change record</span>
              </div>
              <span className="font-mono text-[11px] text-[#777D77]">
                v1.0 → v2.0
              </span>
            </div>
            <div className="divide-y divide-[#DFE1DC] text-[13px]">
              <div className="grid grid-cols-[135px_1fr] gap-4 py-2.5">
                <span className="text-[#777D77]">Entrance facade</span>
                <span className="text-[#252D2B]">
                  <span className="line-through text-[#949993]">Limestone</span>
                  <span className="mx-2 text-[#949993]">→</span>
                  <span className="font-medium">Terracotta</span>
                </span>
              </div>
              <div className="grid grid-cols-[135px_1fr] gap-4 py-2.5">
                <span className="text-[#777D77]">Clubhouse area</span>
                <span className="tabular-nums text-[#252D2B]">
                  <span className="line-through text-[#949993]">1,200 sqm</span>
                  <span className="mx-2 text-[#949993]">→</span>
                  <span className="font-medium">1,350 sqm</span>
                </span>
              </div>
              <div className="grid grid-cols-[135px_1fr] gap-4 py-2.5">
                <span className="text-[#777D77]">Gallery opening</span>
                <span className="tabular-nums text-[#252D2B]">
                  <span className="line-through text-[#949993]">15 Mar 2027</span>
                  <span className="mx-2 text-[#949993]">→</span>
                  <span className="font-medium">22 Mar 2027</span>
                </span>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-[#DFE1DC] pt-3 text-[11.5px] text-[#777D77]">
              <span>Affected: Design, Marketing, Sales</span>
              <span className="rounded-[5px] border border-[#E5D4B3] bg-[#F8F2E6] px-2 py-0.5 font-medium text-[#7F5B20]">
                Pending review
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6 text-[12px] text-[#777D77]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#789581]" />
            Organisation-isolated workspaces
          </span>
          <span className="inline-flex items-center gap-1.5">
            <LockKeyhole className="h-3.5 w-3.5 text-[#789581]" />
            Role-based approval authority
          </span>
        </div>
      </div>

      {/* Right Sign-In Column */}
      <div className="flex min-h-screen flex-col justify-center bg-white px-6 py-12 sm:px-12 lg:px-14 xl:px-20">
        <div className="mx-auto w-full max-w-[400px] space-y-8">
          {/* Mobile Brand */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <BrandMark />
            <span className="text-[14px] font-semibold tracking-[-0.015em] text-[#252D2B]">
              Project Change Desk
            </span>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-[24px] font-semibold tracking-[-0.025em] text-[#252D2B]">
              Sign in to workspace
            </h2>
            <p className="text-[14px] leading-relaxed text-[#777D77]">
              Enter your organisation email to access assigned project dossiers and change reviews.
            </p>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Work email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="alpha.reviewer@cedar.example"
                {...form.register("email")}
              />
              {form.formState.errors.email && (
                <p className="text-[12px] text-[#843B32]">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <span className="text-[11.5px] text-[#949993]">
                  Mocked in Phase 1
                </span>
              </div>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                {...form.register("password")}
              />
              {form.formState.errors.password && (
                <p className="text-[12px] text-[#843B32]">
                  {form.formState.errors.password.message}
                </p>
              )}
            </div>

            {authError && (
              <div className="rounded-[7px] border border-[#E2C3BE] bg-[#F7EAE8] px-3 py-2 text-[12.5px] text-[#843B32]">
                {authError}
              </div>
            )}

            <Button type="submit" className="w-full h-10">
              <span>Sign in</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {/* Development-only Synthetic Seed Account Access */}
          <div className="space-y-3 border-t border-[#DFE1DC] pt-6">
            <div className="flex items-center justify-between">
              <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                Phase 1 test accounts
              </p>
              <span className="rounded-[5px] bg-[#ECEBE6] px-1.5 py-0.5 text-[10.5px] font-medium text-[#5E6560]">
                Dev only
              </span>
            </div>
            <p className="text-[12.5px] leading-relaxed text-[#777D77]">
              Select a fictional account below to preview role-specific navigation and strict organisation isolation. Backend JWT authentication is wired in Phase 2.
            </p>

            <div className="space-y-3 pt-1">
              {ORGANISATIONS.map((org) => (
                <div key={org.id} className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[#949993]">
                    {org.name}
                  </p>
                  <div className="space-y-1">
                    {SEED_USERS.filter((u) => u.organisationId === org.id).map(
                      (account) => (
                        <button
                          key={account.id}
                          type="button"
                          onClick={() => handleSeedSelect(account.id)}
                          className="group flex w-full items-center justify-between gap-3 rounded-[8px] border border-[#DFE1DC] bg-[#F9F9F6] px-3 py-2 text-left transition-colors hover:border-[#789581] hover:bg-white cursor-pointer"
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
          </div>
        </div>
      </div>
    </div>
  );
}
