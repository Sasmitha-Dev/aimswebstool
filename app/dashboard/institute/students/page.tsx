import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { InstituteOnboarding } from "@/components/institute/institute-onboarding";
import {
  StudentProgressInspector,
  type StudentListItem,
} from "@/components/shared/student-progress-inspector";

export const dynamic = "force-dynamic";

export default async function InstituteStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string }>;
}) {
  const { userId } = await requireRole("institute_admin");
  const { studentId } = await searchParams;
  const supabase = await createClient();

  const { data: institute } = await supabase
    .from("institutes")
    .select("id")
    .eq("admin_id", userId)
    .single();

  if (!institute) return <InstituteOnboarding adminId={userId} />;

  const { data: enrollments } = await supabase
    .from("enrollments")
    .select("student_id, students(id, qr_code_token, profiles(full_name, email))")
    .eq("institute_id", institute.id);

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
      scope="institute"
      instituteId={institute.id}
      initialStudentId={studentId}
    />
  );
}
