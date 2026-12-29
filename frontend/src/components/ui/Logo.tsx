import { cn } from "@/lib/cn";

type LogoProps = {
  className?: string;
  variant?: "full" | "mark";
  /** Use light colours (for dark navy backgrounds). */
  tone?: "dark" | "light";
};

/** WriteWise wordmark + mark. */
export function Logo({ className, variant = "full", tone = "dark" }: LogoProps) {
  const wordColor = tone === "light" ? "text-white" : "text-navy-900";
  const accent = tone === "light" ? "text-peach-400" : "text-peach-500";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill={tone === "light" ? "#1a2950" : "#0f1b3a"} />
        <path
          d="M20 44V20l12 14 12-14v24"
          fill="none"
          stroke={tone === "light" ? "#f6a877" : "#f2905b"}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="44" cy="20" r="3.5" fill={tone === "light" ? "#f6a877" : "#f2905b"} />
      </svg>
      {variant === "full" && (
        <span className={cn("font-display text-xl font-bold tracking-tight", wordColor)}>
          Write<span className={accent}>Wise</span>
        </span>
      )}
    </span>
  );
}
