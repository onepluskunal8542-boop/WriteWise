import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  defaultTabId?: string;
  className?: string;
}

/** Simple accessible tab strip used across modules (dashboards, settings, docs). */
export function Tabs({ items, defaultTabId, className }: TabsProps) {
  const [activeId, setActiveId] = useState<string>(
    defaultTabId ?? items[0]?.id ?? "",
  );
  const active = items.find((i) => i.id === activeId) ?? items[0];

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label="Tabs"
        className="flex gap-1 overflow-x-auto border-b border-navy-100"
      >
        {items.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={item.id === active?.id}
            onClick={() => setActiveId(item.id)}
            className={cn(
              "whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors",
              item.id === active?.id
                ? "border-peach-500 text-navy-900"
                : "border-transparent text-gray-500 hover:text-navy-700",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {active && (
        <div role="tabpanel" className="pt-5">
          {active.content}
        </div>
      )}
    </div>
  );
}
