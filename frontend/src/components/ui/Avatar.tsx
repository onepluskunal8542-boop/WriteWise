import { cn } from "@/lib/cn";

type Size = "sm" | "md" | "lg";

const sizeClasses: Record<Size, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
};

const palette = [
  "bg-forest-600 text-white",
  "bg-forest-400 text-white",
  "bg-forest-800 text-white",
  "bg-sage-dark text-forest-900",
  "bg-stone-300 text-ink-700",
];

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function colorFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}

export interface AvatarProps {
  name: string;
  size?: Size;
  className?: string;
  src?: string;
}

export function Avatar({ name, size = "md", className, src }: AvatarProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center overflow-hidden rounded-full font-semibold",
        sizeClasses[size],
        !src && colorFor(name),
        className,
      )}
      title={name}
      aria-label={name}
    >
      {src ? <img src={src} alt={name} className="h-full w-full object-cover" /> : initials(name)}
    </span>
  );
}
