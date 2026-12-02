import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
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
  ] = await Promise.all([
    db
      .from("institutes")
      .select("id, name, slug, address, contact_info, admin_id, profiles(full_name)")
      .order("name"),
    db
      .from("profiles")
      .select("id, role, full_name, email, phone, subject")
      .order("full_name"),
    db.from("students").select("id, qr_code_token, guardian_contact"),
    db
      .from("institute_teachers")
      .select("id, institute_id, teacher_id, status, institutes(name)"),
    db
      .from("enrollments")
      .select("id, student_id, class_id, classes(title), institutes(name)"),
    db
      .from("classes")
      .select("id, title, institutes(name)")
      .order("title"),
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
    .map((p) => ({
      id: p.id,
      full_name: p.full_name,
      email: p.email,
      phone: p.phone,
      subject: p.subject ?? null,
      affiliations: (affiliations ?? [])
        .filter((a) => a.teacher_id === p.id)
        .map((a) => ({
          id: a.id,
          institute_id: a.institute_id,
          institute_name:
            (a.institutes as { name?: string } | null)?.name ?? "Institute",
          status: a.status,
        })),
    }));

  const mappedStudents: GoldenStudent[] = (profiles ?? [])
    .filter((p) => p.role === "student")
    .map((p) => {
      const stu = (studentsData ?? []).find((s) => s.id === p.id);
      return {
        id: p.id,
        full_name: p.full_name,
        email: p.email,
        phone: p.phone,
        guardian_contact: stu?.guardian_contact ?? null,
        qr_code_token: stu?.qr_code_token ?? "—",
        enrollments: (enrollments ?? [])
          .filter((e) => e.student_id === p.id)
          .map((e) => ({
            id: e.id,
            class_id: e.class_id,
            class_title:
              (e.classes as { title?: string } | null)?.title ?? "Class",
            institute_name:
              (e.institutes as { name?: string } | null)?.name ?? "Institute",
          })),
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
