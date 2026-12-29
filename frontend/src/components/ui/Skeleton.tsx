import { cn } from "@/lib/cn";

/** Loading placeholder block (pulsing). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-lg bg-stone-200/70", className)} />;
}
