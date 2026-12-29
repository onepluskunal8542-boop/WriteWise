import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ArrowRight, Check, Sparkles } from "@/components/ui/icons";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/cn";

/**
 * Pricing presentation (integration pass).
 *
 * Honesty rules for this page:
 * - WriteWise is free during its current preview; there is **no payment
 *   processing**, no checkout, and no fake "subscribed" state anywhere.
 * - Paid tiers show **indicative planned pricing** with disabled
 *   "Coming soon" actions until billing actually launches.
 */

interface Tier {
  name: string;
  tagline: string;
  price: string;
  period: string;
  features: string[];
  cta: "signup" | "soon";
  highlighted?: boolean;
}

const TIERS: Tier[] = [
  {
    name: "Starter",
    tagline: "For everyday writing",
    price: "₹0",
    period: "free, forever",
    features: [
      "AI Writing Studio (8 operations)",
      "Unlimited personal documents",
      "18 built-in templates + your own",
      "Organisation workspace & settings",
    ],
    cta: "signup",
  },
  {
    name: "Professional",
    tagline: "For regular professional writers",
    price: "₹499",
    period: "/ month · planned",
    features: [
      "Everything in Starter",
      "Priority AI response queue",
      "Advanced document analytics",
      "Multiple workspaces",
    ],
    cta: "soon",
    highlighted: true,
  },
  {
    name: "Team",
    tagline: "For small teams writing together",
    price: "₹999",
    period: "/ seat / month · planned",
    features: [
      "Everything in Professional",
      "Shared team workspace settings",
      "Admin user management",
      "Priority support",
    ],
    cta: "soon",
  },
];

const FAQS: { q: string; a: string }[] = [
  {
    q: "Is WriteWise charging right now?",
    a: "No. WriteWise is currently free while in preview. There is no checkout and we never ask for card details — the paid tiers above show indicative planned pricing only.",
  },
  {
    q: "Which plan is my workspace on?",
    a: "Every workspace created during the preview is on the free Starter experience. Nothing is locked behind a paywall yet, and no account will be charged without a separate, clearly announced billing launch.",
  },
  {
    q: "When will paid plans be available?",
    a: "Billing comes after the core product (documents, templates, analytics) is complete. Until then, paid-tier buttons on this page stay disabled as 'Coming soon' so nothing looks purchasable when it isn't.",
  },
];

export default function Pricing() {
  return (
    <div className="min-h-screen bg-cream font-body text-navy-900">
      <header className="sticky top-0 z-40 border-b border-navy-100 bg-white/90 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label="WriteWise home">
            <Logo />
          </Link>
          <nav
            className="hidden items-center gap-7 text-sm font-medium text-navy-700 md:flex"
            aria-label="Pricing"
          >
            <a href="#plans" className="hover:text-navy-950">
              Plans
            </a>
            <a href="#faq" className="hover:text-navy-950">
              FAQ
            </a>
            <Link to="/" className="hover:text-navy-950">
              Home
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login">
              <Button variant="ghost" size="sm" className="hidden sm:inline-flex">
                Sign in
              </Button>
            </Link>
            <Link to="/signup">
              <Button size="sm" rightIcon={<ArrowRight size={16} />}>
                Get started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="container-page">
        <section className="mx-auto max-w-3xl pb-10 pt-14 text-center sm:pt-20">
          <Badge tone="peach">
            <Sparkles size={14} /> Free during preview
          </Badge>
          <h1 className="mt-5 font-display text-4xl font-bold leading-tight text-navy-950 sm:text-5xl">
            Simple pricing, honest about what&apos;s live
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-gray-600 sm:text-lg">
            Everything you see in WriteWise today — AI Writing Studio, documents,
            templates, analytics and organisation settings — is available on the free
            plan while we finish the product.
          </p>
          <p
            className="mx-auto mt-6 max-w-2xl rounded-2xl border border-peach-300 bg-peach-50 px-4 py-3 text-sm text-navy-800"
            role="note"
          >
            <strong className="font-semibold">No billing yet.</strong> Paid plans below
            show indicative planned pricing. There is no checkout and no card will be
            charged — paid buttons stay disabled until billing actually launches.
          </p>
        </section>

        <section id="plans" aria-label="Plans" className="pb-16">
          <div className="grid items-stretch gap-6 lg:grid-cols-3">
            {TIERS.map((tier) => (
              <Card
                key={tier.name}
                className={cn(
                  "flex flex-col p-7",
                  tier.highlighted &&
                    "border-2 border-peach-400 shadow-[0_18px_50px_-20px_rgba(23,36,59,0.35)]",
                )}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold text-navy-950">
                    {tier.name}
                  </h2>
                  {tier.highlighted && (
                    <span className="rounded-full bg-peach-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-peach-700">
                      Most popular · planned
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-gray-500">{tier.tagline}</p>
                <p className="mt-6">
                  <span className="font-display text-4xl font-bold text-navy-950">
                    {tier.price}
                  </span>{" "}
                  <span className="text-sm text-gray-500">{tier.period}</span>
                </p>
                <ul className="mt-6 flex-1 space-y-3 text-sm text-navy-800">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check size={17} className="mt-0.5 shrink-0 text-peach-500" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <div className="mt-8">
                  {tier.cta === "signup" ? (
                    <Link to="/signup" className="block">
                      <Button className="w-full" rightIcon={<ArrowRight size={16} />}>
                        Create free account
                      </Button>
                    </Link>
                  ) : (
                    <>
                      <Button className="w-full" disabled aria-disabled="true">
                        Coming soon
                      </Button>
                      <p className="mt-2 text-center text-xs text-gray-400">
                        Not purchasable yet — no payment is taken.
                      </p>
                    </>
                  )}
                </div>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-gray-400">
            Prices are indicative planning figures in INR and may change before any
            paid launch. The free preview experience is identical for every account
            today.
          </p>
        </section>

        <section id="faq" aria-label="Frequently asked questions" className="mx-auto max-w-3xl pb-20">
          <h2 className="text-center font-display text-3xl font-bold text-navy-950">
            Questions, answered plainly
          </h2>
          <div className="mt-8 space-y-4">
            {FAQS.map((faq) => (
              <Card key={faq.q} className="p-6">
                <h3 className="font-display text-base font-semibold text-navy-950">
                  {faq.q}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">{faq.a}</p>
              </Card>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link to="/signup">
              <Button size="lg" rightIcon={<ArrowRight size={18} />}>
                Start writing free
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-navy-100 bg-white">
        <div className="container-page flex flex-col items-center justify-between gap-3 py-6 text-sm text-gray-500 sm:flex-row">
          <p>WriteWise — write better, together.</p>
          <p className="flex gap-5">
            <Link to="/" className="hover:text-navy-900">
              Home
            </Link>
            <Link to="/login" className="hover:text-navy-900">
              Sign in
            </Link>
            <Link to="/signup" className="hover:text-navy-900">
              Create account
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
