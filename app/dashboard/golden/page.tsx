import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { getCurrentBillingMonth } from "@/lib/utils";
import {
  GoldenPortal,
  type GoldenClassOption,
  type GoldenInstitute,
  type GoldenStudent,
  type GoldenTeacher,
} from "@/components/golden/golden-portal";

export const dynamic = "force-dynamic";

export default async function GoldenPortalPage() {
  await requireRole("golden_admin");
  const supabase = await createClient();
  const billingMonth = getCurrentBillingMonth();

  let db = supabase;
  try {
    db = createAdminClient();
  } catch {
    // Fallback
  }

  const [
    { data: institutes },
    { data: profiles },
    { data: studentsData },
    { data: affiliations },
    { data: enrollments },
    { data: classes },
    { data: fees },
    { data: attendance },
    { data: examResults },
  ] = await Promise.all([
    db
      .from("institutes")
      .select("id, name, slug, address, contact_info, admin_id, profiles(full_name)")
      .order("name"),
    db
      .from("profiles")
      .select("id, role, full_name, email, phone, subject, created_at")
      .order("full_name"),
    db.from("students").select("id, qr_code_token, guardian_contact"),
    db
      .from("institute_teachers")
      .select("id, institute_id, teacher_id, status, institutes(name)"),
    db
      .from("enrollments")
      .select(
        "id, student_id, class_id, status, is_free_card, enrolled_at, classes(title, teacher_id, profiles(full_name)), institutes(name)"
      ),
    db
      .from("classes")
      .select(
        "id, title, subject, teacher_id, day_of_week, start_time, end_time, monthly_fee, institutes(name), classrooms(name_or_number)"
      )
      .order("title"),
    db
      .from("fee_payments")
      .select("student_id, class_id, billing_month, amount, status"),
    db.from("attendance").select("student_id, class_id, status"),
    db
      .from("exam_results")
      .select("student_id, marks, grade, is_published, exams(title, max_marks)"),
  ]);

  const mappedInstitutes: GoldenInstitute[] = (institutes ?? []).map((i) => ({
    id: i.id,
    name: i.name,
    slug: i.slug,
    address: i.address,
    contact_info: i.contact_info,
    admin_name:
      (i.profiles as { full_name?: string } | null)?.full_name ?? "Admin",
  }));

  const mappedTeachers: GoldenTeacher[] = (profiles ?? [])
    .filter((p) => p.role === "teacher")
    .map((p) => {
      const teacherClasses = (classes ?? [])
        .filter((c) => c.teacher_id === p.id)
        .map((c) => ({
          id: c.id,
          title: c.title,
          subject: c.subject,
          institute_name:
            (c.institutes as { name?: string } | null)?.name ?? "Institute",
          hall_name:
            (c.classrooms as { name_or_number?: string } | null)
              ?.name_or_number ?? "TBA",
          day_of_week: c.day_of_week,
          start_time: c.start_time,
          monthly_fee: Number(c.monthly_fee),
          enrolled_count: (enrollments ?? []).filter((e) => e.class_id === c.id)
            .length,
        }));

      return {
        id: p.id,
        full_name: p.full_name,
        email: p.email,
        phone: p.phone,
        subject: p.subject ?? null,
        joined_at: p.created_at,
        affiliations: (affiliations ?? [])
          .filter((a) => a.teacher_id === p.id)
          .map((a) => ({
            id: a.id,
            institute_id: a.institute_id,
            institute_name:
              (a.institutes as { name?: string } | null)?.name ?? "Institute",
            status: a.status,
          })),
        classes: teacherClasses,
      };
    });

  const mappedStudents: GoldenStudent[] = (profiles ?? [])
    .filter((p) => p.role === "student")
    .map((p) => {
      const stu = (studentsData ?? []).find((s) => s.id === p.id);
      const stuEnrollments = (enrollments ?? []).filter(
        (e) => e.student_id === p.id
      );
      const stuFees = (fees ?? []).filter((f) => f.student_id === p.id);
      const stuAtt = (attendance ?? []).filter((a) => a.student_id === p.id);
      const stuResults = (examResults ?? []).filter(
        (r) => r.student_id === p.id
      );

      const totalPaid = stuFees
        .filter((f) => f.status === "paid")
        .reduce((sum, f) => sum + Number(f.amount), 0);

      const attPresent = stuAtt.filter(
        (a) => a.status === "present" || a.status === "late"
      ).length;
      const attRate =
        stuAtt.length > 0 ? Math.round((attPresent / stuAtt.length) * 100) : 0;

      return {
        id: p.id,
        full_name: p.full_name,
        email: p.email,
        phone: p.phone,
        guardian_contact: stu?.guardian_contact ?? null,
        qr_code_token: stu?.qr_code_token ?? "—",
        joined_at: p.created_at,
        attendance_summary: `${attRate}% (${attPresent}/${stuAtt.length})`,
        total_paid: totalPaid,
        exam_results: stuResults.map((r) => {
          const ex = r.exams as { title?: string; max_marks?: number } | null;
          return {
            title: ex?.title ?? "Exam",
            marks: Number(r.marks),
            max_marks: Number(ex?.max_marks ?? 100),
            grade: r.grade ?? "—",
            is_published: r.is_published,
          };
        }),
        enrollments: stuEnrollments.map((e) => {
          const cls = e.classes as unknown as {
            title?: string;
            profiles?: { full_name?: string } | null;
          } | null;
          const curFee = stuFees.find(
            (f) =>
              f.class_id === e.class_id && f.billing_month === billingMonth
          );
          const feeStatus = e.is_free_card
            ? "free_card"
            : curFee?.status === "paid"
            ? "paid"
            : "unpaid";

          return {
            id: e.id,
            class_id: e.class_id,
            class_title: cls?.title ?? "Class",
            teacher_name: cls?.profiles?.full_name ?? "Teacher",
            institute_name:
              (e.institutes as { name?: string } | null)?.name ?? "Institute",
            admission_status: e.status,
            fee_status: feeStatus,
          };
        }),
      };
    });

  const mappedClasses: GoldenClassOption[] = (classes ?? []).map((c) => ({
    id: c.id,
    title: c.title,
    institute_name:
      (c.institutes as { name?: string } | null)?.name ?? "Institute",
  }));

  const adminUsers = (profiles ?? [])
    .filter((p) => p.role === "institute_admin" || p.role === "golden_admin")
    .map((p) => ({
      id: p.id,
      full_name: p.full_name,
      email: p.email,
    }));

  return (
    <GoldenPortal
      institutes={mappedInstitutes}
      teachers={mappedTeachers}
      students={mappedStudents}
      classes={mappedClasses}
      adminUsers={adminUsers}
    />
  );
}
