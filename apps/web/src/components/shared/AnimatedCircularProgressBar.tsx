import { cn } from "@/lib/utils";

interface AnimatedCircularProgressBarProps {
  value: number;
  min?: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  gaugePrimaryColor?: string;
  gaugeSecondaryColor?: string;
  className?: string;
}

/**
 * Adapted from the supplied Magic UI AnimatedCircularProgressBar component.
 * Connected strictly to real upload progress percentages (no artificial intervals).
 */
export function AnimatedCircularProgressBar({
  value,
  min = 0,
  max = 100,
  size = 64,
  strokeWidth = 6,
  gaugePrimaryColor = "#789581",
  gaugeSecondaryColor = "#ECEBE6",
  className,
}: AnimatedCircularProgressBarProps) {
  const clamped = Math.min(max, Math.max(min, value));
  const percent = ((clamped - min) / (max - min)) * 100;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percent / 100) * circumference;

  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={gaugeSecondaryColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={gaugePrimaryColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-150 ease-out motion-reduce:transition-none"
        />
      </svg>
      <span className="absolute font-mono text-[12px] font-medium tabular-nums text-[#252D2B]">
        {Math.round(percent)}%
      </span>
    </div>
  );
}
