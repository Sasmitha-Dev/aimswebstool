import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import {
  TeacherTimetable,
  type TeacherTimetableItem,
} from "@/components/teacher/teacher-timetable";

export const dynamic = "force-dynamic";

export default async function TeacherTimetablePage() {
  const { userId } = await requireRole("teacher");
  const supabase = await createClient();

  const { data: classes } = await supabase
    .from("classes")
    .select(
      "id, title, subject, day_of_week, start_time, end_time, institutes(name), classrooms(name_or_number)"
    )
    .eq("teacher_id", userId)
    .eq("is_active", true)
    .order("day_of_week")
    .order("start_time");

  const classIds = (classes ?? []).map((c) => c.id);
  const { data: enrollments } =
    classIds.length > 0
      ? await supabase
          .from("enrollments")
          .select("class_id")
          .in("class_id", classIds)
          .eq("status", "active")
      : { data: [] };

  const mapped: TeacherTimetableItem[] = (classes ?? []).map((c) => ({
    id: c.id,
    title: c.title,
    subject: c.subject,
    instituteName:
      (c.institutes as { name?: string } | null)?.name ?? "Institute",
    hallName:
      (c.classrooms as { name_or_number?: string } | null)?.name_or_number ??
      "Hall TBA",
    dayOfWeek: c.day_of_week,
    startTime: c.start_time,
    endTime: c.end_time,
    enrolledCount: (enrollments ?? []).filter((e) => e.class_id === c.id)
      .length,
  }));

  return <TeacherTimetable classes={mapped} />;
}
