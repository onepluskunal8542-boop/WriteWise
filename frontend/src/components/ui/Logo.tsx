import { cn } from "@/lib/cn";

type LogoProps = {
  className?: string;
  variant?: "full" | "mark";
  /** Use light colours (for dark forest backgrounds). */
  tone?: "dark" | "light";
};

/** WriteWise wordmark + mark. */
export function Logo({ className, variant = "full", tone = "dark" }: LogoProps) {
  const wordColor = tone === "light" ? "text-white" : "text-ink";
  const accent = tone === "light" ? "text-sage" : "text-forest-500";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill={tone === "light" ? "#315C4C" : "#203E32"} />
        <path
          d="M20 44V20l12 14 12-14v24"
          fill="none"
          stroke="#D7E4D9"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="44" cy="20" r="3.5" fill="#D7E4D9" />
      </svg>
      {variant === "full" && (
        <span className={cn("font-display text-xl font-bold tracking-tight", wordColor)}>
          Write<span className={accent}>Wise</span>
        </span>
      )}
    </span>
  );
}
