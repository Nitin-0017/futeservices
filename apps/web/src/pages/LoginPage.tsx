import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { BrandMark } from "@/components/layout/Sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid work email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [authError, setAuthError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    const result = await signIn(values.email, values.password);
    if (!result.ok) {
      setAuthError(
        result.error ??
          "Invalid email or password. Please check your credentials and try again.",
      );
      return;
    }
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
        <div className="mx-auto w-full max-w-[380px] space-y-8">
          {/* Mobile Brand */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <BrandMark />
            <div>
              <p className="text-[14px] font-semibold leading-tight tracking-[-0.015em] text-[#252D2B]">
                Project Change Desk
              </p>
              <p className="text-[11px] text-[#777D77]">
                Document Change Intelligence
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-[26px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#252D2B]">
              Sign in
            </h2>
            <p className="text-[14px] leading-relaxed text-[#777D77]">
              Access your organisation’s project briefs, revision comparisons, and change approvals.
            </p>
          </div>

          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-5"
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor="email">Work email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="name@company.com"
                className="h-10"
                aria-invalid={Boolean(form.formState.errors.email)}
                {...form.register("email")}
              />
              {form.formState.errors.email && (
                <p className="text-[12px] text-[#843B32]" role="alert">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="h-10 pr-10"
                  aria-invalid={Boolean(form.formState.errors.password)}
                  {...form.register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[5px] p-1 text-[#777D77] transition-colors hover:bg-[#ECEBE6] hover:text-[#252D2B] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#789581] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
              {form.formState.errors.password && (
                <p className="text-[12px] text-[#843B32]" role="alert">
                  {form.formState.errors.password.message}
                </p>
              )}
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-[7px] border border-[#E2C3BE] bg-[#F7EAE8] px-3.5 py-2.5 text-[12.5px] leading-snug text-[#843B32]"
              >
                {authError}
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-10"
              disabled={form.formState.isSubmitting}
            >
              <span>Sign in</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="border-t border-[#DFE1DC] pt-5 text-[12px] leading-relaxed text-[#949993]">
            Access is restricted to authorised organisation members. Contact your workspace administrator if you need an account or role update.
          </p>
        </div>
      </div>
    </div>
  );
}
