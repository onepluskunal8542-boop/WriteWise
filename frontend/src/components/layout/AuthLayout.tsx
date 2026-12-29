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
 * Split-screen shell for authentication pages: deep-navy brand panel on
 * desktop (stacks away on tablet/mobile), cream form area with a white card.
 * Built purely from the Phase 1 design system (Logo, Card, tokens, type).
 */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-cream lg:grid lg:grid-cols-2">
      {/* Brand panel (desktop) */}
      <aside className="relative hidden overflow-hidden bg-navy-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden="true"
          className="absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-navy-800/70"
        />
        <div
          aria-hidden="true"
          className="absolute -right-20 top-24 h-56 w-56 rounded-full border-[14px] border-navy-800/80"
        />
        <div className="relative">
          <Link to="/" aria-label="WriteWise home">
            <Logo tone="light" />
          </Link>
        </div>
        <div className="relative max-w-md">
          <h2 className="font-display text-4xl font-bold leading-tight text-white xl:text-5xl">
            Write Better.
            <br />
            Communicate <span className="text-peach-400">Smarter.</span>
          </h2>
          <p className="mt-5 leading-relaxed text-navy-200">
            The organisational writing platform with AI assistance, professional
            templates and analytics in secure, isolated workspaces.
          </p>
          <ul className="mt-8 space-y-3">
            {PANEL_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-3 text-sm text-navy-100">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-peach-500/20 text-peach-300">
                  <Check size={14} />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-navy-300">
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
          <Card className="p-7 shadow-card-hover sm:p-9">
            <h1 className="font-display text-2xl font-bold text-navy-950">{title}</h1>
            {subtitle && (
              <p className="mt-2 text-sm leading-relaxed text-gray-500">{subtitle}</p>
            )}
            <div className="mt-6">{children}</div>
            {footer && (
              <div className="mt-7 border-t border-navy-100 pt-5 text-center text-sm text-gray-500">
                {footer}
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
