import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Modal,
  ProgressBar,
  Select,
  Skeleton,
  StatCard,
  Tabs,
  Textarea,
  Avatar,
} from "@/components/ui";
import {
  Palette,
  Type,
  Box,
  BarChart3,
  PenLine,
  Layers,
  Globe,
  Users,
  Check,
  Mail,
  AlertTriangle,
  FileText,
} from "@/components/ui/icons";
import { fetchHealth, fetchDbHealth, type DbHealthStatus, type HealthStatus } from "@/lib/api";
import { CHART_THEME } from "@/lib/chartTheme";

/* ------------------------------------------------------------------ */
const NAV_ITEMS = [
  { label: "Overview", href: "/design-system", icon: <Palette size={18} />, badge: "Showcase" },
  { label: "Landing page", href: "/", icon: <Globe size={18} /> },
  { label: "Style guide", href: "/design-system", icon: <Type size={18} /> },
  { label: "Components", href: "/design-system", icon: <Box size={18} /> },
  { label: "Analytics preview", href: "/design-system", icon: <BarChart3 size={18} /> },
];

const SWATCHES: { name: string; hex: string; bg: string; textClass: string }[] = [
  { name: "Paper", hex: "#F7F7F3", bg: "bg-paper", textClass: "text-ink-900" },
  { name: "Ink", hex: "#222722", bg: "bg-ink", textClass: "text-white" },
  { name: "Forest (primary)", hex: "#315C4C", bg: "bg-forest-500", textClass: "text-white" },
  { name: "Dark Forest", hex: "#203E32", bg: "bg-forest-700", textClass: "text-white" },
  { name: "Stone", hex: "#E8E9E1", bg: "bg-stone-100", textClass: "text-ink-900" },
  { name: "Sage", hex: "#D7E4D9", bg: "bg-sage", textClass: "text-ink-900" },
  { name: "Forest 50", hex: "#EFF4F0", bg: "bg-forest-50", textClass: "text-ink-900" },
  { name: "Ink 400 (secondary text)", hex: "#767C72", bg: "bg-ink-400", textClass: "text-white" },
];

/** Sample data — clearly labelled, used only to validate the chart foundation. */
const SAMPLE_SCORES = [
  { day: "Mon", score: 68, suggestions: 12 },
  { day: "Tue", score: 74, suggestions: 9 },
  { day: "Wed", score: 71, suggestions: 11 },
  { day: "Thu", score: 82, suggestions: 7 },
  { day: "Fri", score: 88, suggestions: 5 },
  { day: "Sat", score: 84, suggestions: 6 },
  { day: "Sun", score: 91, suggestions: 4 },
];

function SectionCard({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card id={id} className="scroll-mt-24">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
export default function DesignSystem() {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("Priya Sharma");
  const [draft, setDraft] = useState(
    "Dear team, please note that the meeting has been moved. Kindly update your calendars.",
  );
  const [apiStatus, setApiStatus] = useState<HealthStatus | null>(null);
  const [dbStatus, setDbStatus] = useState<DbHealthStatus | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [health, db] = await Promise.all([fetchHealth(), fetchDbHealth()]);
        if (!cancelled) {
          setApiStatus(health);
          setDbStatus(db);
        }
      } catch (err) {
        if (!cancelled) setApiError(err instanceof Error ? err.message : "Backend unreachable");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AppShell navItems={NAV_ITEMS}>
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Intro */}
        <Card className="border-forest-200 bg-forest-50">
          <CardContent className="py-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <h1 className="font-display text-2xl font-bold text-ink-900">
                  WriteWise UI foundation
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">
                  Every screen is built from this system: dark-forest navigation, forest
                  primary actions, warm Paper backgrounds, white cards, Stone hairlines
                  and Sage accents. This page is the living reference — if a component
                  isn&apos;t here, it doesn&apos;t ship.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge tone="primary">Showcase</Badge>
                <Badge tone="success" dot>Responsive</Badge>
                <Badge tone="info">React + TypeScript + Tailwind</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Foundations */}
        <SectionCard
          id="foundations"
          title="Colour foundations"
          description="Single source of truth: frontend/tailwind.config.js. Avoid neon, heavy gradients and glassmorphism."
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SWATCHES.map((s) => (
              <div key={s.name} className={`rounded-2xl p-4 ${s.bg} ${s.textClass}`}>
                <p className="text-sm font-semibold">{s.name}</p>
                <p className="text-xs opacity-80">{s.hex}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 space-y-2 border-t border-stone-100 pt-5">
            <p className="font-display text-3xl font-bold text-ink-900">Fraunces — headings &amp; navigation</p>
            <p className="text-base text-ink-800">
              Inter — body text, forms and tables, legible at small sizes with
              tabular-friendly numerals for analytics. Newsreader (17px / 1.65) carries
              document content in the editor, templates and AI Studio.
            </p>
            <p className="text-sm text-ink-400">Inter regular / secondary text · captions · hints</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-300">
              Eyebrow labels use uppercase + tracking
            </p>
          </div>
        </SectionCard>

        {/* Buttons */}
        <SectionCard
          id="components"
          title="Buttons"
          description="Forest = primary action. White/Stone = secondary surfaces. Danger is reserved for destructive actions."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button loading>Saving…</Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="sm">Small</Button>
            <Button size="md">Medium (default)</Button>
            <Button size="lg">Large</Button>
            <Button leftIcon={<Check size={16} />}>With icon</Button>
          </div>
        </SectionCard>

        {/* Forms */}
        <SectionCard
          id="forms"
          title="Form controls"
          description="Accessible labels, hint and error states. These exact styles are reused by auth, onboarding and settings."
        >
          <div className="grid gap-5 md:grid-cols-2">
            <Input
              label="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              hint="Shown on proposals and audit logs."
              leftIcon={<Users size={16} />}
            />
            <Input
              label="Work email"
              placeholder="you@company.com"
              leftIcon={<Mail size={16} />}
              error="Enter a valid company email address."
            />
            <Select label="Department" defaultValue="marketing" hint="Managed by your organisation admin.">
              <option value="marketing">Marketing</option>
              <option value="sales">Sales</option>
              <option value="support">Customer Support</option>
              <option value="engineering">Engineering</option>
            </Select>
            <div className="rounded-xl bg-paper-100 p-4 text-sm text-ink-800">
              <p className="font-semibold">Live value check</p>
              <p className="mt-1 text-ink-400">Name field currently reads: “{name || "—"}”</p>
            </div>
            <div className="md:col-span-2">
              <Textarea
                label="Draft message"
                rows={4}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                hint={`${draft.length} characters — run writing checks in the AI Studio.`}
              />
            </div>
          </div>
        </SectionCard>

        {/* Feedback */}
        <SectionCard
          id="feedback"
          title="Badges, avatars, progress & loading"
          description="Status language is consistent everywhere: forest = success and primary, amber = warning, red = error, sage = AI insights."
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge>Neutral</Badge>
            <Badge tone="primary">Free (preview)</Badge>
            <Badge tone="success" dot>Active</Badge>
            <Badge tone="warning" dot>Pending approval</Badge>
            <Badge tone="info">Org-wide</Badge>
            <Badge tone="sage">AI suggestion</Badge>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <Avatar name="Priya Sharma" size="sm" />
            <Avatar name="Priya Sharma" size="md" />
            <Avatar name="Priya Sharma" size="lg" />
            <span className="text-sm text-ink-400">Initials avatars with deterministic brand colours</span>
          </div>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <ProgressBar value={68} label="Weekly writing goal" />
            <ProgressBar value={92} label="Onboarding progress" />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Skeleton className="h-11 w-40" />
            <Skeleton className="h-11 w-64" />
            <Button onClick={() => setModalOpen(true)}>Open modal demo</Button>
          </div>
        </SectionCard>

        {/* Stats + chart */}
        <SectionCard
          id="analytics"
          title="Stat cards & charts (Recharts)"
          description="Sample data below exists only to validate the chart foundation — real analytics live on the Analytics page."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Average clarity score" value="84.2" delta="+6.1 pts" trend="up" hint="vs last week" icon={<BarChart3 size={18} />} />
            <StatCard label="Documents reviewed" value="1,248" delta="+12%" trend="up" hint="this month" icon={<FileText size={18} />} />
            <StatCard label="Style-guide adherence" value="91%" delta="-2 pts" trend="down" hint="needs attention" icon={<AlertTriangle size={18} />} />
          </div>
          <div className="mt-6 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={SAMPLE_SCORES} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.colors.grid} vertical={false} />
                <XAxis dataKey="day" tick={CHART_THEME.axisTick} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={CHART_THEME.axisTick} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={CHART_THEME.tooltipStyle} />
                <Area type="monotone" dataKey="score" name="Clarity score" stroke={CHART_THEME.colors.forest} fill={CHART_THEME.colors.sage} fillOpacity={0.45} strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-ink-300">Sample data for design validation only.</p>
        </SectionCard>

        {/* Tabs */}
        <SectionCard
          id="tabs"
          title="Tabs pattern"
          description="Used for dashboard views, settings sections and document tools. Fully keyboard-focusable buttons."
        >
          <Tabs
            items={[
              {
                id: "overview",
                label: "Overview",
                content: (
                  <p className="text-sm leading-relaxed text-ink-500">
                    The overview tab summarises key numbers for the current role. Managers see
                    their departments; employees see only their own workspace.
                  </p>
                ),
              },
              {
                id: "usage",
                label: "Usage",
                content: (
                  <p className="text-sm leading-relaxed text-ink-500">
                    Usage surfaces writing activity computed from saved documents on the
                    server — drafts stay private to each member; organisation-wide
                    rollups are Admin-only.
                  </p>
                ),
              },
              {
                id: "accessibility",
                label: "Accessibility",
                content: (
                  <ul className="space-y-2 text-sm text-ink-500">
                    {["Visible focus rings on every interactive element", "Colour is never the only feedback signal (labels + icons accompany tones)", "Target sizes meet WCAG touch guidance; layouts reflow at 360px"].map((t) => (
                      <li key={t} className="flex gap-2">
                        <Check size={16} className="mt-0.5 shrink-0 text-forest-600" /> {t}
                      </li>
                    ))}
                  </ul>
                ),
              },
            ]}
          />
        </SectionCard>

        {/* API status */}
        <SectionCard
          id="api"
          title="Backend API contract"
          description="Live check against GET /api/v1/health and /health/db (Vite proxies /api → FastAPI :8000 in development)."
        >
          {apiError ? (
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="warning" dot>Backend unreachable</Badge>
              <p className="text-sm text-ink-400">
                {apiError}. Start it with <code className="rounded bg-paper-100 px-1.5 py-0.5 text-ink-800">uvicorn app.main:app --port 8000</code> in{" "}
                <code className="rounded bg-paper-100 px-1.5 py-0.5 text-ink-800">backend/</code>.
              </p>
            </div>
          ) : apiStatus ? (
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="success" dot>API {apiStatus.status}</Badge>
              {dbStatus && (
                <Badge tone={dbStatus.status === "ok" ? "success" : "warning"} dot>
                  Database {dbStatus.status}
                  {dbStatus.database ? ` — ${dbStatus.database}` : ""}
                </Badge>
              )}
              <span className="text-sm text-ink-400">
                {apiStatus.service} v{apiStatus.version}
                {dbStatus?.detail ? ` · ${dbStatus.detail}` : ""}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-6 w-40" />
              <span className="text-sm text-ink-300">Checking backend…</span>
            </div>
          )}
          <CardFooter className="-mx-6 -mb-5 mt-6 flex flex-wrap gap-2 px-6">
            <Badge tone="neutral">GET /</Badge>
            <Badge tone="neutral">GET /api/v1/health</Badge>
            <Badge tone="neutral">GET /api/v1/health/db</Badge>
            <span className="text-xs text-ink-300">Interactive OpenAPI docs at the backend /docs route.</span>
          </CardFooter>
        </SectionCard>

        {/* Responsive notes */}
        <SectionCard
          id="responsive"
          title="Responsive behaviour"
          description="Desktop, tablet and mobile share the same components; only layout changes."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: <Globe size={18} />, title: "Desktop (≥1024px)", text: "Persistent dark-forest sidebar, wide content column, multi-column card grids." },
              { icon: <Layers size={18} />, title: "Tablet (640–1023px)", text: "Sidebar becomes an overlay drawer; grids collapse to two columns; search hides." },
              { icon: <PenLine size={18} />, title: "Mobile (<640px)", text: "Single-column stacking, full-width tap targets (min 44px), drawer navigation." },
            ].map((c) => (
              <div key={c.title} className="rounded-2xl border border-stone-100 bg-paper-100 p-4">
                <p className="flex items-center gap-2 font-semibold text-ink-900">
                  <span className="text-forest-600">{c.icon}</span> {c.title}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-ink-400">{c.text}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm text-ink-400">
            Try resizing this window or opening it on a phone — the sidebar above collapses
            into a drawer with the menu button in the top bar.
          </p>
        </SectionCard>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Modal demo"
        description="Backdrop click or Escape closes this dialog."
      >
        <p className="text-sm leading-relaxed text-ink-500">
          This is the shared modal used for confirmations, template previews and quick
          actions across WriteWise. Press Escape or click outside to dismiss.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
          <Button onClick={() => setModalOpen(false)}>Got it</Button>
        </div>
      </Modal>
    </AppShell>
  );
}
