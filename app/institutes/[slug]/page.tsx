import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Building2, Clock, MapPin, Phone, User } from "lucide-react";
import { createClient } from "@/utils/supabase/server";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { PublicFooter } from "@/components/layout/public-footer";
import { Badge } from "@/components/ui/badge";
import { TeacherAvatar } from "@/components/shared/teacher-avatar";
import { formatCurrency, formatTime12h, getDayName } from "@/lib/utils";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: institute } = await supabase
    .from("institutes")
    .select("name, address")
    .eq("slug", slug)
    .single();

  if (!institute) {
    return { title: "Institute Not Found" };
  }

  return {
    title: `${institute.name} — Classes & Timetable`,
    description: `Explore classes, teachers, hall schedules, and monthly fees at ${institute.name}${
      institute.address ? ` (${institute.address})` : ""
    } on AIMS.`,
  };
}

export default async function InstituteDetailPage({ params }: Props) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: institute } = await supabase
    .from("institutes")
    .select("id, name, slug, address, contact_info, created_at")
    .eq("slug", slug)
    .single();

  if (!institute) {
    notFound();
  }

  const { data: classes } = await supabase
    .from("classes")
    .select(
      "id, title, subject, monthly_fee, day_of_week, start_time, end_time, profiles(full_name, avatar_url), classrooms(name_or_number, max_capacity)"
    )
    .eq("institute_id", institute.id)
    .eq("is_active", true)
    .order("day_of_week", { ascending: true })
    .order("start_time", { ascending: true });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: institute.name,
    address: institute.address ?? undefined,
    telephone: institute.contact_info ?? undefined,
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: `${institute.name} Courses`,
      itemListElement: (classes ?? []).map((c) => ({
        "@type": "Course",
        name: c.title,
        description: `${c.subject} — ${getDayName(c.day_of_week)} ${formatTime12h(c.start_time)}`,
      })),
    },
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PublicNavbar />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
                <Building2 className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                  {institute.name}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[#475569]">
                  {institute.address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {institute.address}
                    </span>
                  )}
                  {institute.contact_info && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {institute.contact_info}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <Link
              href="/register?role=student"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#4F46E5] px-5 text-sm font-medium text-white hover:bg-[#4338CA]"
            >
              Enroll as Student
            </Link>
          </div>
        </div>

        <section className="mt-8">
          <h2 className="text-lg font-semibold text-[#0F172A]">
            Active Classes & Weekly Timetable
          </h2>

          {!classes || classes.length === 0 ? (
            <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#475569]">
              No active classes listed at this institute yet.
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {classes.map((cls) => {
                const teacherProfile = cls.profiles as {
                  full_name?: string;
                  avatar_url?: string | null;
                } | null;
                const teacherName =
                  teacherProfile?.full_name ?? "Assigned Lecturer";
                const teacherAvatarUrl = teacherProfile?.avatar_url ?? null;
                const hallName =
                  (cls.classrooms as { name_or_number?: string } | null)
                    ?.name_or_number ?? "Hall TBA";

                return (
                  <div
                    key={cls.id}
                    className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="indigo">{cls.subject}</Badge>
                        <span className="font-mono-num text-xs font-semibold text-[#0F172A]">
                          {formatCurrency(Number(cls.monthly_fee))}/mo
                        </span>
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-[#0F172A]">
                        {cls.title}
                      </h3>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1.5 text-xs text-[#475569]">
                          <p className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{teacherName}</span>
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            {getDayName(cls.day_of_week)} •{" "}
                            <span className="font-mono-num">
                              {formatTime12h(cls.start_time)} –{" "}
                              {formatTime12h(cls.end_time)}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Classroom: {hallName}
                          </p>
                        </div>
                        <TeacherAvatar
                          name={teacherName}
                          avatarUrl={teacherAvatarUrl}
                          size="lg"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
