import { cn } from "@/lib/cn";

export interface ProgressBarProps {
  /** 0–100 */
  value: number;
  label?: string;
  className?: string;
  barClassName?: string;
}

/** Thin progress indicator (quota usage, writing score, onboarding progress…). */
export function ProgressBar({ value, label, className, barClassName }: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div className={className}>
      {label && (
        <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-gray-500">
          <span>{label}</span>
          <span className="text-navy-800">{pct}%</span>
        </div>
      )}
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-navy-100"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Progress"}
      >
        <div
          className={cn("h-full rounded-full gradient-peach transition-all", barClassName)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
