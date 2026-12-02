import Link from "next/link";
import type { Metadata } from "next";
import { Building2, MapPin, Phone, ArrowRight } from "lucide-react";
import { createClient } from "@/utils/supabase/server";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { PublicFooter } from "@/components/layout/public-footer";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Academic Institute Directory",
  description:
    "Browse verified academic institutes, tuition centers, and seminar halls powered by AIMS. View live class schedules, teachers, and enrollment options.",
};

export default async function InstitutesDirectoryPage() {
  const supabase = await createClient();
  const { data: institutes } = await supabase
    .from("institutes")
    .select("id, name, slug, address, contact_info, logo_url, created_at")
    .order("created_at", { ascending: false });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "AIMS Academic Institute Directory",
    itemListElement: (institutes ?? []).map((inst, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "EducationalOrganization",
        name: inst.name,
        address: inst.address ?? undefined,
      },
    })),
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PublicNavbar />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E8F0] pb-6">
          <div>
            <Badge variant="indigo" className="mb-2">
              Verified Directory
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-[#0F172A]">
              Academic Institutes
            </h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              Discover tuition institutes, view weekly class timetables, and
              enroll using your unified student QR pass.
            </p>
          </div>
          <Link
            href="/register?role=institute_admin"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4F46E5] px-4 text-xs font-medium text-white hover:bg-[#4338CA]"
          >
            Register Your Institute
          </Link>
        </div>

        {!institutes || institutes.length === 0 ? (
          <div className="mt-10 rounded-xl border border-[#E2E8F0] bg-white p-12 text-center">
            <Building2 className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-4 text-base font-semibold text-[#0F172A]">
              No institutes published yet
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Once an Institute Admin registers their academy, it will appear
              here automatically for student discovery.
            </p>
            <Link
              href="/register?role=institute_admin"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white hover:bg-[#4338CA]"
            >
              Onboard First Institute
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {institutes.map((inst) => (
              <Link
                key={inst.id}
                href={`/institutes/${inst.slug}`}
                className="group flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-[#4F46E5]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5]">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <Badge variant="emerald">Active</Badge>
                  </div>
                  <h2 className="mt-4 text-base font-semibold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors">
                    {inst.name}
                  </h2>
                  {inst.address && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#475569]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{inst.address}</span>
                    </p>
                  )}
                  {inst.contact_info && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[#475569]">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{inst.contact_info}</span>
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs font-medium text-[#4F46E5]">
                  <span>View classes & schedule</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
