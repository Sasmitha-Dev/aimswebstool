import Link from "next/link";
import type { Metadata } from "next";
import { Clock, GraduationCap, MapPin, User } from "lucide-react";
import { createClient } from "@/utils/supabase/server";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { PublicFooter } from "@/components/layout/public-footer";
import { Badge } from "@/components/ui/badge";
import { TeacherAvatar } from "@/components/shared/teacher-avatar";
import { formatCurrency, formatTime12h, getDayName } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Courses & Tuition Classes",
  description:
    "Browse live tuition classes, seminars, and courses across all AIMS-powered academic institutes.",
};

export default async function CoursesPage() {
  const supabase = await createClient();
  const { data: classes } = await supabase
    .from("classes")
    .select(
      "id, title, subject, monthly_fee, day_of_week, start_time, end_time, institutes(name, slug), profiles(full_name, avatar_url), classrooms(name_or_number)"
    )
    .eq("is_active", true)
    .order("subject", { ascending: true });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "AIMS Course & Tuition Directory",
    itemListElement: (classes ?? []).map((cls, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "Course",
        name: cls.title,
        description: `${cls.subject} class every ${getDayName(cls.day_of_week)}`,
        provider: {
          "@type": "EducationalOrganization",
          name: (cls.institutes as { name?: string } | null)?.name ?? "AIMS Institute",
        },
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
              Course Catalog
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-[#0F172A]">
              Courses & Tuition Classes
            </h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              Enroll with multiple teachers across multiple institutes using one
              AIMS student account.
            </p>
          </div>
          <Link
            href="/register?role=student"
            className="inline-flex h-9 items-center rounded-lg bg-[#4F46E5] px-4 text-xs font-medium text-white hover:bg-[#4338CA]"
          >
            Enroll in a Class
          </Link>
        </div>

        {!classes || classes.length === 0 ? (
          <div className="mt-10 rounded-xl border border-[#E2E8F0] bg-white p-12 text-center">
            <GraduationCap className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-4 text-base font-semibold text-[#0F172A]">
              No active courses listed yet
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Institutes can publish new classes and seminars directly from
              their Admin Portal.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((cls) => {
              const inst = cls.institutes as { name?: string; slug?: string } | null;
              const teacher = cls.profiles as {
                full_name?: string;
                avatar_url?: string | null;
              } | null;
              const hall = cls.classrooms as { name_or_number?: string } | null;

              return (
                <div
                  key={cls.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="indigo">{cls.subject}</Badge>
                      <span className="font-mono-num text-xs font-semibold text-[#0F172A]">
                        {formatCurrency(Number(cls.monthly_fee))}/mo
                      </span>
                    </div>
                    <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
                      {cls.title}
                    </h2>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1.5 text-xs text-[#475569]">
                        <p className="flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {teacher?.full_name ?? "Lecturer"}
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {inst?.slug ? (
                              <Link
                                href={`/institutes/${inst.slug}`}
                                className="text-[#4F46E5] hover:underline"
                              >
                                {inst.name}
                              </Link>
                            ) : (
                              inst?.name ?? "Institute"
                            )}
                            {hall?.name_or_number ? ` • ${hall.name_or_number}` : ""}
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          {getDayName(cls.day_of_week)} •{" "}
                          <span className="font-mono-num">
                            {formatTime12h(cls.start_time)} –{" "}
                            {formatTime12h(cls.end_time)}
                          </span>
                        </p>
                      </div>
                      <TeacherAvatar
                        name={teacher?.full_name ?? "Lecturer"}
                        avatarUrl={teacher?.avatar_url ?? null}
                        size="lg"
                      />
                    </div>
                  </div>
                  <Link
                    href="/dashboard/student"
                    className="mt-5 inline-flex h-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#0F172A] hover:bg-slate-100"
                  >
                    Enroll via Student Portal
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
