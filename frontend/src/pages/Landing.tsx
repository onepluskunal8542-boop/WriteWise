import { useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/Logo";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  Sparkles,
  PenLine,
  Layers,
  BookOpen,
  Users,
  BarChart3,
  CreditCard,
  ShieldCheck,
  ArrowRight,
  Check,
  Globe,
  MessageSquare,
  Target,
} from "@/components/ui/icons";
import { useAuth } from "@/auth/AuthContext";

/* ------------------------------------------------------------------ */
/*  Illustrative tone-switcher demo (client-side only, labelled)       */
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
    note: "Same information in 40% fewer words.",
  },
};

function ToneDemo() {
  const [tone, setTone] = useState<keyof typeof TONE_SAMPLES>("Formal");
  const sample = TONE_SAMPLES[tone];
  return (
    <Card className="p-6 shadow-card-hover">
      <div className="flex items-center justify-between gap-3">
        <p className="inline-flex items-center gap-2 font-display text-base font-semibold text-navy-900">
          <Sparkles size={18} className="text-peach-500" />
          Writing assistant
        </p>
        <Badge tone="lavender">Illustrative preview</Badge>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Tone demo">
        {Object.keys(TONE_SAMPLES).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tone === t}
            onClick={() => setTone(t as keyof typeof TONE_SAMPLES)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors",
              tone === t
                ? "bg-peach-500 text-white"
                : "bg-navy-50 text-navy-700 hover:bg-navy-100",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <p className="mt-4 min-h-[5.5rem] rounded-xl bg-cream-100 p-4 text-[15px] leading-relaxed text-navy-800">
        {sample.text}
      </p>
      <p className="mt-3 text-sm text-gray-500">{sample.note}</p>

      <div className="mt-5 space-y-4 border-t border-navy-100 pt-5">
        <ProgressBar value={86} label="Clarity score" />
        <ProgressBar value={72} label="Tone match — formal" />
        <div className="flex flex-wrap gap-2">
          <Badge tone="success" dot>
            Grammar improved
          </Badge>
          <Badge tone="info" dot>
            3 suggestions ready
          </Badge>
          <Badge tone="peach">Organisation style applied</Badge>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
const FEATURES = [
  {
    icon: <Sparkles size={22} />,
    title: "AI Writing Assistant",
    text: "Draft, rewrite, summarise and expand with AI — using your organisation's default tone, language and document type.",
  },
  {
    icon: <PenLine size={22} />,
    title: "Grammar, Tone & Clarity",
    text: "Correction, tone conversion and writing analysis — with an explanation for every suggestion.",
  },
  {
    icon: <Layers size={22} />,
    title: "Smart Templates",
    text: "A library of professional templates for emails, announcements, reports and more — plus your own personal templates.",
  },
  {
    icon: <BookOpen size={22} />,
    title: "Documents & Editor",
    text: "A rich-text editor with autosave, search, sorting and archiving — your drafts are always up to date.",
  },
  {
    icon: <Target size={22} />,
    title: "Organisation Settings",
    text: "Admins set the default tone, language and document type once — every member's workspace starts aligned.",
  },
  {
    icon: <BarChart3 size={22} />,
    title: "Writing Analytics",
    text: "Genuine personal statistics for everyone, and organisation-wide document insights for admins — computed from real saved work.",
  },
  {
    icon: <CreditCard size={22} />,
    title: "Simple, Honest Pricing",
    text: "Free during the preview. Paid plans are planned with indicative pricing on the pricing page — no payments are taken until billing launches.",
  },
  {
    icon: <ShieldCheck size={22} />,
    title: "Secure Multi-Tenancy",
    text: "Every organisation's data is isolated, with server-side role permissions enforced on every request.",
  },
];

const ROLES = [
  {
    name: "Super Admin",
    scope: "Platform-wide",
    points: ["User accounts", "Organisation-wide analytics", "Organisation settings", "Template library"],
  },
  {
    name: "Organisation Admin",
    scope: "Whole organisation",
    points: ["Team members & roles", "Organisation-wide analytics", "Templates & documents", "Organisation settings"],
  },
  {
    name: "Manager",
    scope: "Assigned departments",
    points: ["AI writing assistant", "Documents & drafts", "Templates & history", "Personal analytics"],
  },
  {
    name: "Employee",
    scope: "Personal workspace",
    points: ["AI writing assistant", "Documents & drafts", "Personal templates", "Personal analytics"],
  },
];

const WORKFLOW = [
  {
    step: "01",
    title: "Onboard your organisation",
    text: "Register a workspace, sign in your team and set organisation preferences — free during the preview.",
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

export default function Landing() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-cream">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-navy-100 bg-white/90 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label="WriteWise home">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-navy-700 md:flex" aria-label="Landing">
            <a href="#features" className="hover:text-navy-950">Features</a>
            <a href="#roles" className="hover:text-navy-950">Roles</a>
            <a href="#workflow" className="hover:text-navy-950">How it works</a>
            <Link to="/pricing" className="hover:text-navy-950">Pricing</Link>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Link to="/app">
                <Button variant="ghost" size="sm" className="hidden sm:inline-flex">My account</Button>
              </Link>
            ) : (
              <Link to="/login">
                <Button variant="ghost" size="sm" className="hidden sm:inline-flex">Sign in</Button>
              </Link>
            )}
            <a href="#features">
              <Button size="sm" rightIcon={<ArrowRight size={16} />}>Explore platform</Button>
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="container-page grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
        <div className="animate-fade-in">
          <Badge tone="peach" dot>AI-powered organisational writing</Badge>
          <h1 className="mt-5 font-display text-4xl font-bold leading-tight text-navy-950 sm:text-5xl">
            Write Better.
            <br />
            Communicate <span className="text-peach-500">Smarter.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-gray-600">
            WriteWise is a multi-tenant SaaS platform that helps every organisation write
            clearly and consistently — AI writing assistance, professional templates
            and genuine analytics in secure, role-based workspaces.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href="#features">
              <Button size="lg" rightIcon={<ArrowRight size={18} />}>See what it does</Button>
            </a>
            <Link to="/pricing">
              <Button size="lg" variant="secondary">See pricing</Button>
            </Link>
          </div>
          <ul className="mt-8 space-y-2 text-sm text-navy-700">
            {["Isolated workspaces for every organisation", "Role-based access — enforced on the server", "AI that respects your brand voice"].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check size={16} className="text-green-600" /> {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="animate-fade-in">
          <ToneDemo />
          <p className="mt-3 text-center text-xs text-gray-400">
            Live tone demo — try the Formal, Friendly and Concise tabs. Full AI arrives in Phase 5.
          </p>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-navy-100 bg-white">
        <div className="container-page grid grid-cols-2 gap-6 py-10 text-center lg:grid-cols-4">
          {[
            ["28", "Product modules"],
            ["4", "User roles"],
            ["100%", "Data isolation per tenant"],
            ["12", "Phased delivery plan"],
          ].map(([value, label]) => (
            <div key={label}>
              <p className="font-display text-3xl font-bold text-navy-900">{value}</p>
              <p className="mt-1 text-sm text-gray-500">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="container-page scroll-mt-24 py-20">
        <div className="max-w-2xl">
          <Badge tone="lavender">Platform modules</Badge>
          <h2 className="mt-4 font-display text-3xl font-bold text-navy-950 sm:text-4xl">
            One writing ecosystem, not a grammar checker
          </h2>
          <p className="mt-3 text-gray-600">
            Everything an organisation needs to communicate well — from drafting to
            templates, organisation defaults and analytics — in a single secure workspace.
          </p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <Card key={f.title} className="p-6 transition-shadow hover:shadow-card-hover">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-peach-50 text-peach-600">
                {f.icon}
              </span>
              <h3 className="mt-4 font-display text-lg font-semibold text-navy-900">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-500">{f.text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="scroll-mt-24 bg-white py-20">
        <div className="container-page">
          <div className="max-w-2xl">
            <Badge tone="info">Role-based workspaces</Badge>
            <h2 className="mt-4 font-display text-3xl font-bold text-navy-950 sm:text-4xl">
              Four roles, four tailored experiences
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {ROLES.map((role) => (
              <Card key={role.name} className="p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white">
                    <Users size={18} />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-navy-900">{role.name}</h3>
                    <p className="text-xs text-gray-500">{role.scope}</p>
                  </div>
                </div>
                <ul className="mt-4 space-y-2">
                  {role.points.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-sm text-navy-700">
                      <Check size={15} className="mt-0.5 shrink-0 text-green-600" /> {p}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="workflow" className="container-page scroll-mt-24 py-20">
        <Badge tone="peach">How it works</Badge>
        <h2 className="mt-4 font-display text-3xl font-bold text-navy-950 sm:text-4xl">
          From signup to on-brand writing in three steps
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {WORKFLOW.map((s) => (
            <Card key={s.step} className="p-6">
              <p className="font-display text-4xl font-bold text-peach-400">{s.step}</p>
              <h3 className="mt-3 font-display text-lg font-semibold text-navy-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-500">{s.text}</p>
            </Card>
          ))}
        </div>

        <div className="mt-14 overflow-hidden rounded-3xl bg-navy-900 px-8 py-12 text-center sm:px-12">
          <MessageSquare className="mx-auto text-peach-400" size={28} />
          <h2 className="mx-auto mt-4 max-w-2xl font-display text-3xl font-bold text-white">
            Ready to write better, together?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-navy-200">
            Start writing with secure sign-in, AI assistance, professional templates
            and genuine analytics — free during the preview, with no payment taken
            until billing launches.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/register">
              <Button size="lg" rightIcon={<ArrowRight size={18} />}>Get started — it&apos;s free</Button>
            </Link>
            <Link to="/pricing">
              <Button size="lg" variant="outline" className="border-navy-600 text-white hover:bg-navy-800">
                View pricing
              </Button>
            </Link>
          </div>
          <p className="mt-6 inline-flex items-center gap-2 text-xs text-navy-300">
            <Globe size={14} /> WriteWise · Write Better. Communicate Smarter.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy-950 py-12 text-navy-200">
        <div className="container-page grid gap-10 md:grid-cols-3">
          <div>
            <Logo tone="light" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-navy-300">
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
          <nav className="space-y-2 text-sm">
            <p className="font-semibold text-white">Get started</p>
            <Link to="/pricing" className="block hover:text-white">Pricing</Link>
            <Link to="/register" className="block hover:text-white">Create account</Link>
            <Link to="/login" className="block hover:text-white">Sign in</Link>
          </nav>
        </div>
        <div className="container-page mt-10 border-t border-navy-800 pt-6 text-xs text-navy-400">
          © {new Date().getFullYear()} WriteWise. Write Better. Communicate Smarter.
        </div>
      </footer>
    </div>
  );
}
