import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  FileBarChart,
  GraduationCap,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { PublicFooter } from "@/components/layout/public-footer";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "AIMS — Multi-Tenant Academic Institute Management System",
  description:
    "Run tuition institutes, multi-institute teachers, and student QR passes from one unified operational platform. Live front-desk QR check-ins, hall conflict prevention, and automated monthly reports.",
};

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "AIMS — Academic Institute Management System",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    description:
      "Multi-tenant SaaS platform connecting Academic Institutes, Teachers, and Students with live QR attendance, fee receipts, hall booking, and automated monthly reporting.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-[#E2E8F0] bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
            <div className="max-w-3xl">
              <Badge variant="indigo" className="mb-4">
                Multi-Tenant Education Operations
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight text-[#0F172A] sm:text-5xl">
                One operational backbone for institutes, teachers, and students.
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-[#475569]">
                AIMS replaces fragmented spreadsheets and paper attendance cards
                with instant front-desk QR check-ins, conflict-free classroom
                booking, digital fee receipts, and automated end-of-month
                financial reporting.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#4338CA] transition-colors"
                >
                  Create an account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/institutes"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-5 py-2.5 text-sm font-medium text-[#0F172A] hover:bg-slate-50 transition-colors"
                >
                  Explore institute directory
                </Link>
              </div>
            </div>

            {/* Clean Operational Preview Strip */}
            <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: QrCode,
                  title: "Front-Desk QR Station",
                  desc: "Scan a student pass to see active class, fee status, and full institute timetable in under a second.",
                },
                {
                  icon: CalendarCheck,
                  title: "Hall Conflict Prevention",
                  desc: "Database-level GiST exclusion constraints make double-booking a classroom mathematically impossible.",
                },
                {
                  icon: FileBarChart,
                  title: "End-of-Month Reports",
                  desc: "Scheduled Edge Functions compile revenue, unpaid balances, and attendance rates automatically.",
                },
                {
                  icon: ShieldCheck,
                  title: "Strict Tenant Isolation",
                  desc: "PostgreSQL Row Level Security ensures each institute, teacher, and student sees only their own data.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#4F46E5]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h2 className="mt-3.5 text-sm font-semibold text-[#0F172A]">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Three Portals Section */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Purpose-built portals for every role
            </h2>
            <p className="mt-2 text-sm text-[#475569]">
              Teachers work across multiple institutes. Students carry one QR
              pass across all their classes. Admins govern halls, fees, and
              attendance in real time.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {/* Institute Admin */}
            <article className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-6">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5]">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <Badge variant="indigo">Admin Portal</Badge>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[#0F172A]">
                  Academic Institutes
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-[#475569]">
                  {[
                    "Configure classrooms, halls, and max capacities",
                    "Live camera QR scanner with instant fee & card status",
                    "Approve teachers and monitor real-time hall occupancy",
                    "Automated monthly revenue & attendance reports (CSV/PDF)",
                  ].map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/register?role=institute_admin"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#4F46E5] hover:text-[#4338CA]"
              >
                Register an institute <ArrowRight className="h-4 w-4" />
              </Link>
            </article>

            {/* Teacher */}
            <article className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-6">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <Badge variant="emerald">Client Portal</Badge>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[#0F172A]">
                  Teachers & Lecturers
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-[#475569]">
                  {[
                    "Unified workspace across multiple affiliated institutes",
                    "Book free halls for extra classes with capacity checks",
                    "Issue or revoke student Free Cards & track fee collections",
                    "Publish exam marks, grades, and student performance notes",
                  ].map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/register?role=teacher"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#4F46E5] hover:text-[#4338CA]"
              >
                Join as a teacher <ArrowRight className="h-4 w-4" />
              </Link>
            </article>

            {/* Student */}
            <article className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-6">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                    <QrCode className="h-5 w-5" />
                  </div>
                  <Badge variant="sky">Client Portal</Badge>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[#0F172A]">
                  Students & Guardians
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-[#475569]">
                  {[
                    "Single downloadable QR pass for every enrolled institute",
                    "Unified weekly timetable with 1-hour class reminders",
                    "Digital fee receipts & clear Paid / Unpaid / Free Card badges",
                    "Published exam grades, teacher remarks, and attendance logs",
                  ].map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/register?role=student"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#4F46E5] hover:text-[#4338CA]"
              >
                Get your student QR pass <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
