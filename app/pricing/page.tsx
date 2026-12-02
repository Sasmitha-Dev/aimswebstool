import Link from "next/link";
import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { PublicFooter } from "@/components/layout/public-footer";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Transparent multi-tenant SaaS pricing for Academic Institutes, Independent Teachers, and Students on AIMS.",
};

const plans = [
  {
    name: "Student & Teacher",
    price: "$0",
    period: "forever",
    badge: "Client Portals",
    variant: "sky" as const,
    description:
      "Always free for students and independent teachers working across affiliated institutes.",
    features: [
      "Personal downloadable QR Pass",
      "Multi-institute unified timetable",
      "Digital fee receipts & exam results",
      "1-hour automated class reminders",
      "Teacher hall booking & exam grading",
    ],
    cta: "Create free account",
    href: "/register",
  },
  {
    name: "Institute Standard",
    price: "$49",
    period: "/ month",
    badge: "Most Popular",
    variant: "indigo" as const,
    description:
      "Complete operational control for growing tuition centers and academies.",
    features: [
      "Up to 15 classrooms & halls",
      "Unlimited front-desk QR check-in stations",
      "Automated monthly financial & attendance reports",
      "Hall conflict prevention & teacher approvals",
      "CSV & printable PDF report exports",
    ],
    cta: "Start institute onboarding",
    href: "/register?role=institute_admin",
  },
  {
    name: "Institute Enterprise",
    price: "$129",
    period: "/ month",
    badge: "Multi-Branch",
    variant: "emerald" as const,
    description:
      "For large multi-hall academies requiring unlimited capacity and priority support.",
    features: [
      "Unlimited classrooms, classes & students",
      "Dedicated Supabase Edge Function cron pipelines",
      "Custom institute directory branding",
      "Multi-desk concurrent QR scanning",
      "Priority SLA & onboarding assistance",
    ],
    cta: "Register enterprise institute",
    href: "/register?role=institute_admin",
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <PublicNavbar />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
            Simple, predictable pricing
          </h1>
          <p className="mt-3 text-base text-[#475569]">
            Students and teachers never pay to access their portals. Institutes
            scale cleanly by hall and operational needs.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-6"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-[#0F172A]">
                    {plan.name}
                  </h2>
                  <Badge variant={plan.variant}>{plan.badge}</Badge>
                </div>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="font-mono-num text-3xl font-bold text-[#0F172A]">
                    {plan.price}
                  </span>
                  <span className="text-sm text-[#475569]">{plan.period}</span>
                </div>
                <p className="mt-3 text-sm text-[#475569]">{plan.description}</p>
                <ul className="mt-6 space-y-2.5 text-sm text-[#0F172A]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href={plan.href}
                className="mt-8 inline-flex h-10 items-center justify-center rounded-lg bg-[#4F46E5] px-4 text-sm font-medium text-white hover:bg-[#4338CA] transition-colors"
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
