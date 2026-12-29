import { cn } from "@/lib/cn";

/** Loading placeholder block (pulsing). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-xl bg-navy-100/70", className)} />;
}
