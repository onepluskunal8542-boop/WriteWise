import { useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/Logo";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  ArrowRight,
  Check,
  ShieldCheck,
  Sparkles,
  User,
} from "@/components/ui/icons";
import { useAuth } from "@/auth/AuthContext";

/* ------------------------------------------------------------------ */
/*  Illustrative tone-switcher preview (client-side only, labelled).   */
/*  The real AI Writing Studio generates live results in-app.          */
/* ------------------------------------------------------------------ */
const TONE_SAMPLES: Record<string, { text: string; note: string }> = {
  Formal: {
    text: "We are writing to inform you that the quarterly review meeting has been rescheduled to Thursday at 10:00 a.m. Kindly update your calendars accordingly.",
    note: "Polite, precise, and suitable for external stakeholders.",
  },
  Friendly: {
    text: "Hi team! Quick heads-up — our quarterly review has moved to Thursday at 10 a.m. Please pop it in your calendar. Thanks!",
    note: "Warm and conversational, with a clear call to action.",
  },
  Concise: {
    text: "Quarterly review moved to Thursday, 10:00 a.m. Please update your calendar.",
    note: "The same information, trimmed to the essentials.",
  },
};

function ToneDemo({ signedIn }: { signedIn: boolean }) {
  const [tone, setTone] = useState<keyof typeof TONE_SAMPLES>("Formal");
  const sample = TONE_SAMPLES[tone];
  return (
    <Card className="p-6 shadow-lift sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <p className="inline-flex items-center gap-2 font-display text-base font-semibold text-ink-900">
          <Sparkles size={18} className="text-forest-500" />
          AI Writing Studio
        </p>
        <Badge tone="neutral">Illustrative preview</Badge>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Tone demo">
        {Object.keys(TONE_SAMPLES).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tone === t}
            onClick={() => setTone(t as keyof typeof TONE_SAMPLES)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors",
              tone === t
                ? "bg-forest-500 text-white"
                : "bg-paper-100 text-ink-600 hover:bg-stone-100 hover:text-ink-900",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <p className="mt-4 min-h-[6.5rem] rounded-lg border border-stone-100 bg-paper p-4 font-editor text-[17px] leading-relaxed text-ink-800">
        {sample.text}
      </p>
      <p className="mt-3 text-sm text-ink-500">{sample.note}</p>

      <ul className="mt-5 space-y-2 border-t border-stone-100 pt-5 text-sm text-ink-600">
        {[
          "Every result stays fully editable",
          "Copy it, or replace your draft selection",
          "An explanation accompanies each AI action",
        ].map((point) => (
          <li key={point} className="flex items-center gap-2">
            <Check size={15} className="shrink-0 text-forest-500" /> {point}
          </li>
        ))}
      </ul>

      <Link
        to={signedIn ? "/app/write" : "/register"}
        className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-forest-600 underline-offset-2 hover:text-forest-700 hover:underline"
      >
        {signedIn ? "Open the AI Writing Studio" : "Create a free account to try the Studio"}
        <ArrowRight size={15} />
      </Link>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
const FEATURES = [
  {
    title: "AI Writing Assistant",
    text: "Draft, rewrite, summarise and expand with live AI — starting from your organisation's default tone, language and document type.",
  },
  {
    title: "Grammar, Tone & Clarity",
    text: "Correction, tone conversion and writing analysis — with an explanation for every suggestion, never a black box.",
  },
  {
    title: "Smart Templates",
    text: "A library of professional templates for emails, reports, proposals and more — plus templates of your own.",
  },
  {
    title: "Documents & Editor",
    text: "A calm rich-text editor with autosave, search, sorting and archiving — your drafts are always up to date.",
  },
  {
    title: "Organisation Settings",
    text: "Admins set the default tone, language and document type once — every member's workspace starts aligned.",
  },
  {
    title: "Writing Analytics",
    text: "Genuine personal statistics for everyone, and organisation-wide document insights for admins — computed from real saved work.",
  },
  {
    title: "Simple, Honest Pricing",
    text: "Free during the preview. Paid plans are planned with indicative pricing on the pricing page — no payments are taken until billing launches.",
  },
  {
    title: "Secure Multi-Tenancy",
    text: "Every organisation's data is isolated, with server-side role permissions enforced on every request.",
  },
];

const ROLES = [
  {
    name: "Organisation Admin",
    scope: "Whole organisation",
    icon: <ShieldCheck size={18} />,
    points: [
      "Manage team members and their roles",
      "Organisation-wide analytics",
      "Organisation settings and writing defaults",
      "Full template library",
    ],
  },
  {
    name: "Employee",
    scope: "Personal workspace",
    icon: <User size={18} />,
    points: [
      "AI Writing Studio in every tone",
      "Documents and rich-text editor",
      "Personal templates",
      "Personal analytics",
    ],
  },
];

const WORKFLOW = [
  {
    step: "01",
    title: "Create your organisation workspace",
    text: "Register, sign in your team and set organisation preferences — free during the preview, with no card details asked for.",
  },
  {
    step: "02",
    title: "Set your organisation defaults",
    text: "Admins choose the default tone, language and document type once — and every member's AI Studio and documents start aligned.",
  },
  {
    step: "03",
    title: "Write better, everywhere",
    text: "Employees draft with AI assistance and professional templates; admins see organisation-wide analytics and control the defaults.",
  },
];

const PROOF_POINTS = [
  "Private workspace per organisation",
  "Roles enforced on the server",
  "Autosave with version protection",
  "Free during preview — no billing yet",
];

export default function Landing() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-paper">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-stone-100 bg-white">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label="WriteWise home">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-ink-600 md:flex" aria-label="Landing">
            <a href="#features" className="hover:text-ink-900">Features</a>
            <a href="#roles" className="hover:text-ink-900">Roles</a>
            <a href="#workflow" className="hover:text-ink-900">How it works</a>
            <Link to="/pricing" className="hover:text-ink-900">Pricing</Link>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Link to="/app">
                <Button size="sm" rightIcon={<ArrowRight size={16} />}>Open workspace</Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm" className="hidden sm:inline-flex">Sign in</Button>
                </Link>
                <Link to="/register">
                  <Button size="sm" rightIcon={<ArrowRight size={16} />}>Get started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="container-page grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
        <div className="animate-fade-in">
          <Badge tone="lavender" dot>AI-powered organisational writing</Badge>
          <h1 className="mt-5 font-display text-5xl font-semibold leading-[1.05] text-ink-900 sm:text-6xl">
            Write better.
            <br />
            Communicate{" "}
            <span className="italic text-forest-600">smarter.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-500">
            WriteWise is a multi-tenant SaaS platform that helps every organisation
            write clearly and consistently — AI writing assistance, professional
            templates and genuine analytics in secure, role-based workspaces.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {user ? (
              <Link to="/app">
                <Button size="lg" rightIcon={<ArrowRight size={18} />}>Open your workspace</Button>
              </Link>
            ) : (
              <Link to="/register">
                <Button size="lg" rightIcon={<ArrowRight size={18} />}>Create a free account</Button>
              </Link>
            )}
            <Link to="/pricing">
              <Button size="lg" variant="secondary">See pricing</Button>
            </Link>
          </div>
          <ul className="mt-8 space-y-2 text-sm text-ink-600">
            {["Isolated workspaces for every organisation", "Role-based access — enforced on the server", "AI that respects your organisation's voice"].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check size={16} className="text-forest-600" /> {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="animate-fade-in">
          <ToneDemo signedIn={Boolean(user)} />
        </div>
      </section>

      {/* Proof points (real product properties — no vanity metrics) */}
      <section className="border-y border-stone-100 bg-white">
        <div className="container-page grid grid-cols-1 gap-4 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {PROOF_POINTS.map((point) => (
            <p key={point} className="flex items-center gap-2.5 text-sm font-medium text-ink-700">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest-50 text-forest-600">
                <Check size={16} />
              </span>
              {point}
            </p>
          ))}
        </div>
      </section>

      {/* Features — editorial numbered rows */}
      <section id="features" className="container-page scroll-mt-24 py-20">
        <div className="max-w-2xl">
          <Badge tone="neutral">Platform features</Badge>
          <h2 className="mt-4 font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
            One writing ecosystem, not a grammar checker
          </h2>
          <p className="mt-3 leading-relaxed text-ink-500">
            Everything an organisation needs to communicate well — from drafting to
            templates, organisation defaults and analytics — in a single secure workspace.
          </p>
        </div>
        <div className="mt-10 grid gap-x-12 sm:grid-cols-2">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="flex gap-5 border-t border-stone-200 py-6">
              <p className="w-10 shrink-0 font-display text-xl font-semibold text-forest-500">
                {String(i + 1).padStart(2, "0")}
              </p>
              <div>
                <h3 className="font-display text-lg font-semibold text-ink-900">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{f.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Roles — the two practical tiers the product actually enforces */}
      <section id="roles" className="scroll-mt-24 border-y border-stone-100 bg-white py-20">
        <div className="container-page">
          <div className="max-w-2xl">
            <Badge tone="neutral">Role-based workspaces</Badge>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
              Two roles, tailored to how you work
            </h2>
            <p className="mt-3 leading-relaxed text-ink-500">
              Permissions are enforced by the server on every request — what you see
              is exactly what your role allows.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {ROLES.map((role) => (
              <Card key={role.name} className="p-7">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-forest-700 text-white">
                    {role.icon}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-ink-900">{role.name}</h3>
                    <p className="text-xs text-ink-400">{role.scope}</p>
                  </div>
                </div>
                <ul className="mt-5 space-y-2.5">
                  {role.points.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-sm text-ink-600">
                      <Check size={15} className="mt-0.5 shrink-0 text-forest-600" /> {p}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
          <p className="mt-5 text-xs leading-relaxed text-ink-400">
            Under the hood, accounts carry stored roles (super admin, organisation admin,
            employee). The interface simply presents the two practical tiers above.
          </p>
        </div>
      </section>

      {/* How it works */}
      <section id="workflow" className="container-page scroll-mt-24 py-20">
        <Badge tone="neutral">How it works</Badge>
        <h2 className="mt-4 font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
          From registration to on-brand writing in three steps
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {WORKFLOW.map((s) => (
            <Card key={s.step} className="p-6">
              <p className="font-display text-4xl font-semibold text-forest-500">{s.step}</p>
              <h3 className="mt-3 font-display text-lg font-semibold text-ink-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-500">{s.text}</p>
            </Card>
          ))}
        </div>

        <div className="mt-14 rounded-2xl bg-forest-700 px-8 py-12 text-center sm:px-12">
          <h2 className="mx-auto mt-0 max-w-2xl font-display text-3xl font-semibold leading-tight text-white sm:text-4xl">
            Ready to write better, together?
          </h2>
          <p className="mx-auto mt-3 max-w-xl leading-relaxed text-sage">
            Start writing with secure sign-in, AI assistance, professional templates
            and genuine analytics — free during the preview, with no payment taken
            until billing launches.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {user ? (
              <Link to="/app">
                <Button size="lg" className="bg-white text-forest-800 hover:bg-sage hover:text-forest-900" rightIcon={<ArrowRight size={18} />}>
                  Open your workspace
                </Button>
              </Link>
            ) : (
              <Link to="/register">
                <Button size="lg" className="bg-white text-forest-800 hover:bg-sage hover:text-forest-900" rightIcon={<ArrowRight size={18} />}>
                  Get started — it&apos;s free
                </Button>
              </Link>
            )}
            <Link to="/pricing">
              <Button
                size="lg"
                variant="secondary"
                className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
              >
                View pricing
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-forest-900 py-12 text-sage">
        <div className="container-page grid gap-10 md:grid-cols-3">
          <div>
            <Logo tone="light" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-sage/80">
              The AI-powered writing ecosystem for organisations — secure, multi-tenant
              and built to scale.
            </p>
          </div>
          <nav aria-label="Footer" className="space-y-2 text-sm">
            <p className="font-semibold text-white">Platform</p>
            <a href="#features" className="block hover:text-white">Features</a>
            <a href="#roles" className="block hover:text-white">Roles</a>
            <a href="#workflow" className="block hover:text-white">How it works</a>
          </nav>
          <nav aria-label="Get started" className="space-y-2 text-sm">
            <p className="font-semibold text-white">Get started</p>
            <Link to="/pricing" className="block hover:text-white">Pricing</Link>
            <Link to="/register" className="block hover:text-white">Create account</Link>
            <Link to="/login" className="block hover:text-white">Sign in</Link>
          </nav>
        </div>
        <div className="container-page mt-10 border-t border-white/10 pt-6 text-xs text-sage/70">
          © {new Date().getFullYear()} WriteWise. Write better. Communicate smarter.
        </div>
      </footer>
    </div>
  );
}
