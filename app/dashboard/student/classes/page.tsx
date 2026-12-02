import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import {
  StudentClassesBrowser,
  type StudentCatalogClass,
} from "@/components/student/student-classes-browser";

export const dynamic = "force-dynamic";

export default async function StudentClassesPage() {
  const { userId } = await requireRole("student");
  const supabase = await createClient();

  const [{ data: classes }, { data: enrollments }] = await Promise.all([
    supabase
      .from("classes")
      .select(
        "id, institute_id, title, subject, monthly_fee, day_of_week, start_time, end_time, institutes(name), profiles(full_name, avatar_url), classrooms(name_or_number)"
      )
      .eq("is_active", true)
      .order("title"),
    supabase
      .from("enrollments")
      .select("id, class_id")
      .eq("student_id", userId)
      .eq("status", "active"),
  ]);

  const mapped: StudentCatalogClass[] = (classes ?? []).map((c) => {
    const en = (enrollments ?? []).find((e) => e.class_id === c.id);
    return {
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
      hall_name:
        (c.classrooms as { name_or_number?: string } | null)?.name_or_number ??
        "Hall TBA",
      day_of_week: c.day_of_week,
      start_time: c.start_time,
      end_time: c.end_time,
      monthly_fee: Number(c.monthly_fee),
      enrollment_id: en?.id ?? null,
    };
  });

  return <StudentClassesBrowser studentId={userId} classes={mapped} />;
}
