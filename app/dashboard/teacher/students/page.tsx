import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import {
  StudentProgressInspector,
  type StudentListItem,
} from "@/components/shared/student-progress-inspector";

export const dynamic = "force-dynamic";

export default async function TeacherStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string }>;
}) {
  const { userId } = await requireRole("teacher");
  const { studentId } = await searchParams;
  const supabase = await createClient();

  const { data: classes } = await supabase
    .from("classes")
    .select("id")
    .eq("teacher_id", userId);

  const classIds = (classes ?? []).map((c) => c.id);

  const { data: enrollments } =
    classIds.length > 0
      ? await supabase
          .from("enrollments")
          .select("student_id, students(id, qr_code_token, profiles(full_name, email))")
          .in("class_id", classIds)
      : { data: [] };

  const uniqueMap = new Map<string, StudentListItem>();
  for (const e of enrollments ?? []) {
    if (uniqueMap.has(e.student_id)) continue;
    const stu = e.students as {
      id?: string;
      qr_code_token?: string;
      profiles?: { full_name?: string; email?: string } | null;
    } | null;
    uniqueMap.set(e.student_id, {
      id: e.student_id,
      fullName: stu?.profiles?.full_name ?? "Student",
      email: stu?.profiles?.email ?? "",
      qrCodeToken: stu?.qr_code_token ?? "",
    });
  }

  const students = Array.from(uniqueMap.values()).sort((a, b) =>
    a.fullName.localeCompare(b.fullName)
  );

  return (
    <StudentProgressInspector
      students={students}
      scope="teacher"
      initialStudentId={studentId}
    />
  );
}
