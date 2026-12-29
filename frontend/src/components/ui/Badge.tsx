import React from "react";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "peach" | "success" | "warning" | "info" | "lavender";

const toneClasses: Record<Tone, string> = {
  neutral: "bg-paper-100 text-ink-600 border-stone-200",
  peach: "bg-forest-500 text-white border-forest-500",
  success: "bg-sage text-forest-800 border-forest-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  info: "bg-forest-50 text-forest-700 border-forest-100",
  lavender: "bg-sage-light text-forest-700 border-sage-dark/60",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  dot?: boolean;
}

export function Badge({ className, tone = "neutral", dot, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
