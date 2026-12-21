import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid work email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function LoginBrandMark({ darkSurface = false }: { darkSurface?: boolean }) {
  return (
    <div
      className={
        darkSurface
          ? "flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-white/15 bg-white/10 text-[#F4F3EF]"
          : "flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#252D2B] text-[#F4F3EF]"
      }
      aria-hidden="true"
    >
      <svg
        width="17"
        height="17"
        viewBox="0 0 16 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect
          x="2"
          y="2"
          width="5"
          height="12"
          rx="1"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <rect x="9" y="2" width="5" height="6.5" rx="1" fill="#789581" />
        <rect
          x="9"
          y="10.5"
          width="5"
          height="3.5"
          rx="1"
          stroke="currentColor"
          strokeWidth="1.2"
          opacity="0.7"
        />
      </svg>
    </div>
  );
}

/**
 * Restrained dark architectural texture echoing the split-panel reference
 * using Project Change Desk's charcoal (#252D2B) and sage (#789581) tones.
 */
function ArchitecturalTexture() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.42]"
      viewBox="0 0 480 720"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
    >
      <defs>
        <pattern
          id="pcd-login-dots"
          x="0"
          y="0"
          width="14"
          height="14"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1.5" cy="1.5" r="1" fill="#789581" fillOpacity="0.4" />
        </pattern>
        <radialGradient id="pcd-login-fade" cx="72%" cy="68%" r="65%">
          <stop offset="0%" stopColor="#789581" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#252D2B" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#181F1D" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pcd-dot-mask" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="white" stopOpacity="0" />
          <stop offset="55%" stopColor="white" stopOpacity="0.55" />
          <stop offset="100%" stopColor="white" stopOpacity="0.95" />
        </linearGradient>
        <mask id="pcd-wave-mask">
          <path
            d="M-40 520 C 90 420, 190 610, 330 430 C 410 330, 460 350, 520 310 L 520 760 L -40 760 Z"
            fill="url(#pcd-dot-mask)"
          />
        </mask>
      </defs>
      <rect width="480" height="720" fill="url(#pcd-login-fade)" />
      <rect
        width="480"
        height="720"
        fill="url(#pcd-login-dots)"
        mask="url(#pcd-wave-mask)"
      />
      <path
        d="M-30 530 C 90 430, 200 610, 340 435 C 420 335, 470 355, 520 320"
        stroke="#789581"
        strokeOpacity="0.28"
        strokeWidth="1"
      />
      <path
        d="M-30 568 C 95 470, 210 640, 355 472 C 430 385, 475 398, 520 370"
        stroke="#FFFFFF"
        strokeOpacity="0.1"
        strokeWidth="1"
      />
    </svg>
  );
}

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
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#1D2422] p-4 sm:p-8 lg:p-10">
      {/* Subtle architectural outer contour lines */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full opacity-[0.14]"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <path
          d="M-80 260 L240 60 L440 220"
          stroke="#789581"
          strokeWidth="1"
        />
        <path
          d="M1120 960 L1320 680 L1520 560"
          stroke="#789581"
          strokeWidth="1"
        />
        <circle cx="1290" cy="180" r="240" stroke="#DFE1DC" strokeWidth="0.6" />
        <circle cx="160" cy="760" r="210" stroke="#DFE1DC" strokeWidth="0.6" />
      </svg>

      {/* Main White Split Container */}
      <main className="relative z-10 grid w-full max-w-[1040px] grid-cols-1 overflow-hidden rounded-[20px] border border-white/10 bg-white p-2.5 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.55)] lg:min-h-[630px] lg:grid-cols-[0.42fr_0.58fr] lg:p-3">
        {/* Left Dark Editorial Visual Panel */}
        <section className="relative hidden flex-col justify-between overflow-hidden rounded-[14px] bg-gradient-to-b from-[#171E1C] via-[#1F2724] to-[#252D2B] p-9 text-[#F4F3EF] lg:flex">
          <ArchitecturalTexture />

          {/* Brand */}
          <div className="relative z-10 flex items-center gap-3">
            <LoginBrandMark darkSurface />
            <div>
              <p className="text-[14px] font-semibold leading-tight tracking-[-0.015em] text-white">
                Project Change Desk
              </p>
              <p className="text-[11.5px] text-[#B7BEB8]">
                Document Change Intelligence
              </p>
            </div>
          </div>

          {/* Core Headline */}
          <div className="relative z-10 my-auto max-w-xs space-y-4 py-12">
            <h1 className="text-[32px] font-semibold leading-[1.15] tracking-[-0.03em] text-white">
              Every project revision deserves a clear record.
            </h1>
            <p className="text-[14px] leading-[1.65] text-[#C1C7C1]">
              Inspect document revisions, understand departmental impacts, and govern every change before it reaches the market.
            </p>
          </div>

          {/* Bottom Security Strip */}
          <div className="relative z-10 rounded-[10px] border border-white/10 bg-white/[0.06] px-4 py-3.5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] bg-[#789581]/20 text-[#9AB6A3]">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
              </div>
              <div>
                <p className="text-[12.5px] font-medium text-white">
                  Organisation-isolated workspace
                </p>
                <p className="mt-0.5 text-[11.5px] leading-snug text-[#AEB5AF]">
                  Role-based approval authority and immutable version history
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Clean White Login Form */}
        <section className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-14 lg:py-10">
          {/* Mobile Brand */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <LoginBrandMark />
            <div>
              <p className="text-[14px] font-semibold leading-tight tracking-[-0.015em] text-[#252D2B]">
                Project Change Desk
              </p>
              <p className="text-[11px] text-[#777D77]">
                Document Change Intelligence
              </p>
            </div>
          </div>

          <div className="mx-auto my-auto w-full max-w-[360px] space-y-7">
            <div className="space-y-2 text-center lg:text-left">
              <h2 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#252D2B]">
                Sign in
              </h2>
              <p className="text-[14px] leading-relaxed text-[#777D77]">
                Enter your work credentials to access assigned project dossiers and change approvals.
              </p>
            </div>

            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="email">Work email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@company.com"
                  className="h-10 rounded-[8px]"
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
                    className="h-10 rounded-[8px] pr-10"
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
                  className="rounded-[8px] border border-[#E2C3BE] bg-[#F7EAE8] px-3.5 py-2.5 text-[12.5px] leading-snug text-[#843B32]"
                >
                  {authError}
                </div>
              )}

              <Button
                type="submit"
                className="mt-2 h-10 w-full rounded-[8px] bg-[#252D2B] text-white hover:bg-[#333D3A]"
                disabled={form.formState.isSubmitting}
              >
                <span>
                  {form.formState.isSubmitting ? "Signing in…" : "Sign in"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          </div>

          <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEBE6] pt-4 text-[11.5px] text-[#949993]">
            <span>© {new Date().getFullYear()} Project Change Desk</span>
            <span>Authorised workspace members only</span>
          </footer>
        </section>
      </main>
    </div>
  );
}
