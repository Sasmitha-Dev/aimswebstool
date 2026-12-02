import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { ExamsManager } from "@/components/teacher/exams-manager";

export default async function TeacherExamsPage() {
  const { userId } = await requireRole("teacher");
  const supabase = await createClient();

  const [{ data: classes }, { data: exams }] = await Promise.all([
    supabase
      .from("classes")
      .select("id, title")
      .eq("teacher_id", userId)
      .eq("is_active", true),
    supabase
      .from("exams")
      .select("id, class_id, title, exam_date, max_marks, classes(title), exam_results(*)")
      .eq("teacher_id", userId)
      .order("exam_date", { ascending: false }),
  ]);

  const classIds = (classes ?? []).map((c) => c.id);
  const { data: enrollments } =
    classIds.length > 0
      ? await supabase
          .from("enrollments")
          .select("class_id, student_id, students(id, profiles(full_name))")
          .in("class_id", classIds)
          .eq("status", "active")
      : { data: [] };

  const mappedClasses = (classes ?? []).map((c) => ({
    id: c.id,
    title: c.title,
    students: (enrollments ?? [])
      .filter((e) => e.class_id === c.id)
      .map((e) => ({
        id: e.student_id,
        full_name:
          (
            e.students as {
              profiles?: { full_name?: string } | null;
            } | null
          )?.profiles?.full_name ?? "Student",
      })),
  }));

  const mappedExams = (exams ?? []).map((ex) => ({
    id: ex.id,
    class_id: ex.class_id,
    class_title:
      (ex.classes as { title?: string } | null)?.title ?? "Class",
    title: ex.title,
    exam_date: ex.exam_date,
    max_marks: Number(ex.max_marks),
    results: (
      (ex.exam_results as Array<{
        id: string;
        student_id: string;
        marks: number;
        grade: string | null;
        remarks: string | null;
        is_published: boolean;
      }>) ?? []
    ).map((r) => ({ ...r, marks: Number(r.marks) })),
  }));

  return (
    <ExamsManager
      teacherId={userId}
      classes={mappedClasses}
      exams={mappedExams}
    />
  );
}
