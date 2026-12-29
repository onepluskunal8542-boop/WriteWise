import React from "react";
import { cn } from "@/lib/cn";
import { ChevronRight } from "./icons";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, label, error, hint, id, children, ...props },
  ref,
) {
  const fieldId = id ?? React.useId();
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium text-navy-800">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={fieldId}
          ref={ref}
          className={cn(
            "h-11 w-full appearance-none rounded-xl border bg-white px-3.5 pr-10 text-sm text-navy-900",
            "transition focus:border-peach-400 focus:outline-none focus:ring-2 focus:ring-peach-400/50",
            error ? "border-red-400" : "border-navy-200",
            className,
          )}
          aria-invalid={!!error}
          {...props}
        >
          {children}
        </select>
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-gray-400">
          <ChevronRight size={16} />
        </span>
      </div>
      {error ? (
        <p className="mt-1.5 text-sm text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-sm text-gray-500">{hint}</p>
      ) : null}
    </div>
  );
});
