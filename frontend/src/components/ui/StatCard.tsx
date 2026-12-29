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
    trend === "up" ? "text-green-600" : trend === "down" ? "text-red-500" : "text-gray-500";
  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-gray-500">{label}</p>
        {icon && (
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-50 text-navy-500">
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 font-display text-2xl font-bold text-navy-900">{value}</p>
      <div className="mt-1 flex items-center gap-2">
        {delta && (
          <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", trendColor)}>
            {trend !== "flat" && <TrendingUp size={14} className={trend === "down" ? "rotate-180" : ""} />}
            {delta}
          </span>
        )}
        {hint && <span className="text-xs text-gray-400">{hint}</span>}
      </div>
    </Card>
  );
}
