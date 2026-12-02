import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { InstituteOnboarding } from "@/components/institute/institute-onboarding";
import { TeachersManager } from "@/components/institute/teachers-manager";

export const dynamic = "force-dynamic";

export default async function InstituteTeachersPage() {
  const { userId } = await requireRole("institute_admin");
  const supabase = await createClient();

  const { data: institute } = await supabase
    .from("institutes")
    .select("id")
    .eq("admin_id", userId)
    .single();

  if (!institute) return <InstituteOnboarding adminId={userId} />;

  const [affRes, { data: classes }, { data: notes }] =
    await Promise.all([
      supabase
        .from("institute_teachers")
        .select("id, teacher_id, status, profiles(full_name, email, phone, subject)")
        .eq("institute_id", institute.id)
        .order("joined_at", { ascending: false }),
      supabase
        .from("classes")
        .select(
          "id, teacher_id, title, subject, day_of_week, start_time, end_time, classrooms(name_or_number)"
        )
        .eq("institute_id", institute.id)
        .eq("is_active", true),
      supabase
        .from("notices")
        .select("id, title, content, created_at, profiles(full_name)")
        .eq("institute_id", institute.id)
        .eq("target_audience", "institute")
        .order("created_at", { ascending: false }),
    ]);

  let affiliations = affRes.data;
  if (affRes.error) {
    const fallback = await supabase
      .from("institute_teachers")
      .select("id, teacher_id, status, profiles(full_name, email, phone)")
      .eq("institute_id", institute.id)
      .order("joined_at", { ascending: false });
    affiliations = (fallback.data ?? []).map((row) => ({
      ...row,
      profiles: row.profiles ? { ...row.profiles, subject: null } : null,
    }));
  }

  const mappedAffiliations = (affiliations ?? []).map((a) => {
    const p = a.profiles as {
      full_name?: string;
      email?: string;
      phone?: string | null;
      subject?: string | null;
    } | null;
    return {
      id: a.id,
      teacher_id: a.teacher_id,
      status: a.status as "active" | "pending",
      full_name: p?.full_name ?? "Teacher",
      email: p?.email ?? "",
      phone: p?.phone ?? null,
      subject: p?.subject ?? null,
    };
  });

  const mappedClasses = (classes ?? []).map((c) => ({
    id: c.id,
    teacher_id: c.teacher_id,
    title: c.title,
    subject: c.subject,
    day_of_week: c.day_of_week,
    start_time: c.start_time,
    end_time: c.end_time,
    hall_name:
      (c.classrooms as { name_or_number?: string } | null)?.name_or_number ??
      "TBA",
  }));

  const mappedNotes = (notes ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    content: n.content,
    sender_name:
      (n.profiles as { full_name?: string } | null)?.full_name ?? "Teacher",
    created_at: n.created_at,
  }));

  return (
    <TeachersManager
      instituteId={institute.id}
      affiliations={mappedAffiliations}
      teacherClasses={mappedClasses}
      teacherNotes={mappedNotes}
    />
  );
}
