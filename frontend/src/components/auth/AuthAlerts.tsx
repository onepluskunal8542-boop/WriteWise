import { AlertTriangle, CheckCircle } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

type Tone = "error" | "warning" | "success";

const toneClasses: Record<Tone, string> = {
  error: "border-red-200 bg-red-50 text-red-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  success: "border-forest-200 bg-forest-50 text-forest-800",
};

/** Consistent inline alert banner for auth forms (error / warning / success). */
export function AuthAlert({
  tone = "error",
  message,
  className,
}: {
  tone?: Tone;
  message: string;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-4 text-sm leading-relaxed",
        toneClasses[tone],
        className,
      )}
    >
      <span className="mt-0.5 shrink-0">
        {tone === "success" ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
      </span>
      <p>{message}</p>
    </div>
  );
}
