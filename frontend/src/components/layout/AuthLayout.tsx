import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/Card";
import { Logo } from "@/components/ui/Logo";
import { Check } from "@/components/ui/icons";

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

const PANEL_POINTS = [
  "AI assistance with tone and language controls",
  "Professional templates for everyday communication",
  "A private, isolated workspace per organisation",
  "Clear analytics for individuals — organisation-wide insights for admins",
];

/**
 * Split-screen shell for authentication pages: a quiet dark-forest brand
 * panel on desktop (stacks to a compact brand header below lg), Paper form
 * area with a white card. Form logic lives in the pages; this shell only
 * carries brand, title and framing.
 */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-2">
      {/* Brand panel (desktop) */}
      <aside className="hidden bg-forest-700 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div>
          <Link to="/" aria-label="WriteWise home">
            <Logo tone="light" />
          </Link>
        </div>
        <div className="max-w-md">
          <h2 className="font-display text-4xl font-semibold leading-[1.08] text-white xl:text-5xl">
            Write better.
            <br />
            Communicate{" "}
            <span className="italic text-sage">smarter.</span>
          </h2>
          <p className="mt-5 leading-relaxed text-sage/90">
            The organisational writing platform with AI assistance, professional
            templates and analytics in secure, isolated workspaces.
          </p>
          <ul className="mt-8 space-y-3">
            {PANEL_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-3 text-sm text-white/85">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-sage">
                  <Check size={14} />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-sage/70">
          WriteWise · Secure multi-tenant workspaces for organisations
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fade-in">
          <div className="mb-8 flex justify-center lg:hidden">
            <Link to="/" aria-label="WriteWise home">
              <Logo />
            </Link>
          </div>
          <Card className="p-7 shadow-card sm:p-9">
            <h1 className="font-display text-2xl font-semibold text-ink-900">{title}</h1>
            {subtitle && (
              <p className="mt-2 text-sm leading-relaxed text-ink-500">{subtitle}</p>
            )}
            <div className="mt-6">{children}</div>
            {footer && (
              <div className="mt-7 border-t border-stone-100 pt-5 text-center text-sm text-ink-500">
                {footer}
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
