import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { InstituteOnboarding } from "@/components/institute/institute-onboarding";
import { ClassesManager } from "@/components/institute/classes-manager";

export default async function InstituteClassesPage() {
  const { userId } = await requireRole("institute_admin");
  const supabase = await createClient();

  const { data: institute } = await supabase
    .from("institutes")
    .select("id")
    .eq("admin_id", userId)
    .single();

  if (!institute) return <InstituteOnboarding adminId={userId} />;

  const [
    { data: classes },
    { data: enrollments },
    { data: affiliations },
    { data: classrooms },
  ] = await Promise.all([
    supabase
      .from("classes")
      .select(
        "id, title, subject, monthly_fee, day_of_week, start_time, end_time, classroom_id, profiles(full_name, avatar_url), classrooms(name_or_number)"
      )
      .eq("institute_id", institute.id)
      .order("day_of_week", { ascending: true }),
    supabase
      .from("enrollments")
      .select("id, class_id, student_id, is_free_card, classes(title, profiles(full_name)), students(qr_code_token, profiles(full_name, email))")
      .eq("institute_id", institute.id)
      .eq("status", "active"),
    supabase
      .from("institute_teachers")
      .select("teacher_id, profiles(id, full_name, email)")
      .eq("institute_id", institute.id)
      .eq("status", "active"),
    supabase
      .from("classrooms")
      .select("*")
      .eq("institute_id", institute.id)
      .eq("is_active", true)
      .order("name_or_number", { ascending: true }),
  ]);

  const classRows = (classes ?? []).map((c) => ({
    id: c.id,
    title: c.title,
    subject: c.subject,
    monthly_fee: Number(c.monthly_fee),
    day_of_week: c.day_of_week,
    start_time: c.start_time,
    end_time: c.end_time,
    classroom_id: c.classroom_id,
    teacher_name:
      (c.profiles as { full_name?: string; avatar_url?: string | null } | null)
        ?.full_name ?? "Teacher",
    teacher_avatar_url:
      (c.profiles as { full_name?: string; avatar_url?: string | null } | null)
        ?.avatar_url ?? null,
    hall_name:
      (c.classrooms as { name_or_number?: string } | null)?.name_or_number ??
      "TBA",
    enrolled_count: (enrollments ?? []).filter((e) => e.class_id === c.id)
      .length,
  }));

  const enrolledStudents = (enrollments ?? []).map((e) => {
    const stu = e.students as {
      qr_code_token?: string;
      profiles?: { full_name?: string; email?: string } | null;
    } | null;
    const cls = e.classes as {
      title?: string;
      profiles?: { full_name?: string } | null;
    } | null;
    return {
      enrollmentId: e.id,
      studentName: stu?.profiles?.full_name ?? "Student",
      studentEmail: stu?.profiles?.email ?? "",
      qrToken: stu?.qr_code_token ?? "",
      classTitle: cls?.title ?? "Class",
      teacherName: cls?.profiles?.full_name ?? "Teacher",
      isFreeCard: e.is_free_card,
    };
  });

  const teacherOptions = (affiliations ?? [])
    .map((a) => a.profiles as unknown as { id: string; full_name: string; email: string } | null)
    .filter((t): t is { id: string; full_name: string; email: string } => Boolean(t));

  return (
    <ClassesManager
      instituteId={institute.id}
      classes={classRows}
      enrolledStudents={enrolledStudents}
      teachers={teacherOptions}
      classrooms={classrooms ?? []}
    />
  );
}
