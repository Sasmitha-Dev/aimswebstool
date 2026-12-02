import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { StudentOverview } from "@/components/student/student-overview";
import { getCurrentBillingMonth } from "@/lib/utils";

export default async function StudentDashboardPage() {
  const { userId } = await requireRole("student");
  const supabase = await createClient();
  const billingMonth = getCurrentBillingMonth();

  const [
    { data: studentRow },
    { data: enrollments },
    { data: payments },
    { data: allClasses },
    { data: allInstitutes },
    { data: reminders },
    { data: notices },
  ] = await Promise.all([
    supabase
      .from("students")
      .select("qr_code_token")
      .eq("id", userId)
      .single(),
    supabase
      .from("enrollments")
      .select(
        "id, class_id, institute_id, is_free_card, classes(title, subject, day_of_week, start_time, profiles(full_name, avatar_url)), institutes(name)"
      )
      .eq("student_id", userId)
      .eq("status", "active"),
    supabase
      .from("fee_payments")
      .select("class_id, status")
      .eq("student_id", userId)
      .eq("billing_month", billingMonth),
    supabase
      .from("classes")
      .select(
        "id, institute_id, title, subject, monthly_fee, day_of_week, start_time, institutes(name), profiles(full_name, avatar_url)"
      )
      .eq("is_active", true)
      .order("title"),
    supabase
      .from("institutes")
      .select("id, name, slug, address, contact_info")
      .order("name"),
    supabase
      .from("class_reminders")
      .select("id, message, created_at")
      .eq("student_id", userId)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("notices")
      .select("id, title, content, created_at, institutes(name)")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const enrolledClassIds = new Set((enrollments ?? []).map((e) => e.class_id));
  const instituteCount = new Set((enrollments ?? []).map((e) => e.institute_id)).size;

  const unpaidCount = (enrollments ?? []).filter((e) => {
    if (e.is_free_card) return false;
    const pay = (payments ?? []).find((p) => p.class_id === e.class_id);
    return pay?.status !== "paid" && pay?.status !== "free_card";
  }).length;

  const availableClasses = (allClasses ?? [])
    .filter((c) => !enrolledClassIds.has(c.id))
    .map((c) => ({
      id: c.id,
      institute_id: c.institute_id,
      institute_name:
        (c.institutes as { name?: string } | null)?.name ?? "Institute",
      title: c.title,
      subject: c.subject,
      teacher_name:
        (c.profiles as { full_name?: string; avatar_url?: string | null } | null)
          ?.full_name ?? "Teacher",
      teacher_avatar_url:
        (c.profiles as { full_name?: string; avatar_url?: string | null } | null)
          ?.avatar_url ?? null,
      day_of_week: c.day_of_week,
      start_time: c.start_time,
      monthly_fee: Number(c.monthly_fee),
    }));

  const mappedNotices = (notices ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    content: n.content,
    institute_name:
      (n.institutes as { name?: string } | null)?.name ?? "Institute",
    created_at: n.created_at,
  }));

  const enrolledClasses = (enrollments ?? []).map((e) => {
    const cls = e.classes as unknown as {
      title?: string;
      subject?: string;
      day_of_week?: number;
      start_time?: string;
      profiles?: { full_name?: string; avatar_url?: string | null } | null;
    } | null;
    const inst = e.institutes as { name?: string } | null;
    return {
      enrollmentId: e.id,
      classId: e.class_id,
      title: cls?.title ?? "Class",
      subject: cls?.subject ?? "",
      instituteName: inst?.name ?? "Institute",
      teacherName: cls?.profiles?.full_name ?? "Teacher",
      teacherAvatarUrl: cls?.profiles?.avatar_url ?? null,
      dayOfWeek: cls?.day_of_week ?? 0,
      startTime: cls?.start_time ?? "08:00:00",
    };
  });

  const institutesList = (allInstitutes ?? []).map((inst) => ({
    id: inst.id,
    name: inst.name,
    slug: inst.slug,
    address: inst.address,
    contact_info: inst.contact_info,
    classCount: (allClasses ?? []).filter((c) => c.institute_id === inst.id)
      .length,
  }));

  return (
    <StudentOverview
      studentId={userId}
      qrToken={studentRow?.qr_code_token ?? "PROVISIONING"}
      enrolledCount={(enrollments ?? []).length}
      instituteCount={instituteCount}
      unpaidCount={unpaidCount}
      enrolledClasses={enrolledClasses}
      availableClasses={availableClasses}
      institutes={institutesList}
      reminders={reminders ?? []}
      notices={mappedNotices}
    />
  );
}
