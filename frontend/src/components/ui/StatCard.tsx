import React from "react";
import { cn } from "@/lib/cn";
import { Card } from "./Card";
import { TrendingUp } from "./icons";

type Trend = "up" | "down" | "flat";

export interface StatCardProps {
  label: string;
  value: string;
  delta?: string;
  trend?: Trend;
  icon?: React.ReactNode;
  hint?: string;
  className?: string;
}

export function StatCard({ label, value, delta, trend = "flat", icon, hint, className }: StatCardProps) {
  const trendColor =
    trend === "up" ? "text-forest-700" : trend === "down" ? "text-red-600" : "text-ink-400";
  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-ink-500">{label}</p>
        {icon && (
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest-50 text-forest-700">
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 font-display text-2xl font-bold text-ink">{value}</p>
      <div className="mt-1 flex items-center gap-2">
        {delta && (
          <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", trendColor)}>
            {trend !== "flat" && <TrendingUp size={14} className={trend === "down" ? "rotate-180" : ""} />}
            {delta}
          </span>
        )}
        {hint && <span className="text-xs text-ink-400">{hint}</span>}
      </div>
    </Card>
  );
}
