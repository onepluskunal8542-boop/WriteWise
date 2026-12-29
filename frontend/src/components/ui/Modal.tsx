import { useEffect, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { X } from "./icons";
import { Card } from "./Card";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

/** Accessible modal dialog (backdrop click + Escape to close). */
export function Modal({ open, onClose, title, description, children, className }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title ?? "Dialog"}
      onClick={onClose}
    >
      <Card
        className={cn("max-h-[90vh] w-full max-w-lg overflow-y-auto shadow-card-hover", className)}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-6 pt-5">
          <div>
            {title && <h2 className="font-display text-lg font-semibold text-navy-900">{title}</h2>}
            {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-gray-500 transition hover:bg-navy-50 hover:text-navy-800"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </Card>
    </div>
  );
}
