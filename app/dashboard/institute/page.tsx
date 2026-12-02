import Link from "next/link";
import {
  Building2,
  CreditCard,
  GraduationCap,
  MessageSquare,
  ScanLine,
  Users,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { InstituteOnboarding } from "@/components/institute/institute-onboarding";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  formatCurrency,
  formatTime12h,
  getCurrentBillingMonth,
  getDayName,
  getSriLankaNow,
} from "@/lib/utils";

export default async function InstituteDashboardPage() {
  const { userId } = await requireRole("institute_admin");
  const supabase = await createClient();

  const { data: institute } = await supabase
    .from("institutes")
    .select("*")
    .eq("admin_id", userId)
    .single();

  if (!institute) {
    return <InstituteOnboarding adminId={userId} />;
  }

  const billingMonth = getCurrentBillingMonth();
  const todayDow = getSriLankaNow().dayOfWeek;

  const [
    { count: classroomCount },
    { count: classCount },
    { data: enrollments },
    { data: payments },
    { data: todayClasses },
    { data: notices },
    { count: pendingTeachers },
  ] = await Promise.all([
    supabase
      .from("classrooms")
      .select("id", { count: "exact", head: true })
      .eq("institute_id", institute.id),
    supabase
      .from("classes")
      .select("id", { count: "exact", head: true })
      .eq("institute_id", institute.id)
      .eq("is_active", true),
    supabase
      .from("enrollments")
      .select("student_id")
      .eq("institute_id", institute.id)
      .eq("status", "active"),
    supabase
      .from("fee_payments")
      .select("amount, status")
      .eq("institute_id", institute.id)
      .eq("billing_month", billingMonth),
    supabase
      .from("classes")
      .select(
        "id, title, subject, start_time, end_time, profiles(full_name), classrooms(name_or_number)"
      )
      .eq("institute_id", institute.id)
      .eq("day_of_week", todayDow)
      .eq("is_active", true)
      .order("start_time", { ascending: true }),
    supabase
      .from("notices")
      .select("id, title, content, created_at, target_audience, profiles(full_name)")
      .eq("institute_id", institute.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("institute_teachers")
      .select("id", { count: "exact", head: true })
      .eq("institute_id", institute.id)
      .eq("status", "pending"),
  ]);

  const uniqueStudents = new Set((enrollments ?? []).map((e) => e.student_id)).size;
  const collectedRevenue = (payments ?? [])
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              {institute.name}
            </h1>
            <Badge variant="emerald">Live</Badge>
          </div>
          <p className="mt-0.5 text-xs text-[#475569]">
            Public URL:{" "}
            <Link
              href={`/institutes/${institute.slug}`}
              className="font-mono-num text-[#4F46E5] hover:underline"
            >
              /institutes/{institute.slug}
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/institute/scanner"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#4F46E5] px-4 text-sm font-medium text-white hover:bg-[#4338CA]"
          >
            <ScanLine className="h-4 w-4" />
            Launch QR Station
          </Link>
          <Link
            href="/dashboard/institute/classes"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#0F172A] hover:bg-slate-50"
          >
            Open New Class
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Active Students
              </span>
              <Users className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 font-mono-num text-2xl font-bold text-[#0F172A]">
              {uniqueStudents}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Active Classes
              </span>
              <GraduationCap className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 font-mono-num text-2xl font-bold text-[#0F172A]">
              {classCount ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Classrooms / Halls
              </span>
              <Building2 className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 font-mono-num text-2xl font-bold text-[#0F172A]">
              {classroomCount ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Revenue ({billingMonth})
              </span>
              <CreditCard className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 font-mono-num text-2xl font-bold text-[#0F172A]">
              {formatCurrency(collectedRevenue)}
            </p>
          </CardContent>
        </Card>
      </div>

      {(pendingTeachers ?? 0) > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <span>
            You have <strong>{pendingTeachers}</strong> pending teacher
            affiliation request(s) awaiting approval.
          </span>
          <Link
            href="/dashboard/institute/teachers"
            className="font-semibold underline"
          >
            Review requests
          </Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Today's Schedule */}
        <Card>
          <CardHeader>
            <CardTitle>Today&apos;s Timetable ({getDayName(todayDow)})</CardTitle>
            <CardDescription>
              Scheduled classes and assigned halls running today
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!todayClasses || todayClasses.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#475569]">
                No regular classes scheduled for {getDayName(todayDow)}.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {todayClasses.map((cls) => {
                  const teacher = (cls.profiles as { full_name?: string } | null)
                    ?.full_name;
                  const hall = (
                    cls.classrooms as { name_or_number?: string } | null
                  )?.name_or_number;
                  return (
                    <div
                      key={cls.id}
                      className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#0F172A]">
                          {cls.title}
                        </p>
                        <p className="text-xs text-[#475569]">
                          {cls.subject} • {teacher ?? "Teacher"} •{" "}
                          {hall ?? "Hall TBA"}
                        </p>
                      </div>
                      <span className="font-mono-num text-xs font-medium text-[#0F172A]">
                        {formatTime12h(cls.start_time)} –{" "}
                        {formatTime12h(cls.end_time)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Teacher Notes & Notices */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Special Notes & Notices</CardTitle>
                <CardDescription>
                  Messages from teachers and institute announcements
                </CardDescription>
              </div>
              <MessageSquare className="h-4 w-4 text-slate-400" />
            </div>
          </CardHeader>
          <CardContent>
            {!notices || notices.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#475569]">
                No recent notices or teacher notes.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {notices.map((n) => {
                  const sender = (n.profiles as { full_name?: string } | null)
                    ?.full_name;
                  return (
                    <div key={n.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-[#0F172A]">
                          {n.title}
                        </p>
                        <Badge variant="neutral">{n.target_audience}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-[#475569]">{n.content}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        From {sender ?? "Staff"} •{" "}
                        {new Date(n.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
