import React from "react";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "peach" | "success" | "warning" | "info" | "lavender";

const toneClasses: Record<Tone, string> = {
  neutral: "bg-navy-50 text-navy-700 border-navy-100",
  peach: "bg-peach-50 text-peach-700 border-peach-200",
  success: "bg-green-50 text-green-700 border-green-200",
  warning: "bg-amber-50 text-amber-700 border-amber-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  lavender: "bg-lavender-50 text-lavender-500 border-lavender-200",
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
