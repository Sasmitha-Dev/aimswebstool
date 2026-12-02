import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { TeacherWorkspace } from "@/components/teacher/teacher-workspace";
import { getCurrentBillingMonth } from "@/lib/utils";

export default async function TeacherDashboardPage() {
  const { userId } = await requireRole("teacher");
  const supabase = await createClient();
  const billingMonth = getCurrentBillingMonth();

  const [{ data: affiliations }, { data: allInstitutes }, { data: classes }] =
    await Promise.all([
      supabase
        .from("institute_teachers")
        .select("status, institutes(id, name)")
        .eq("teacher_id", userId),
      supabase.from("institutes").select("id, name").order("name"),
      supabase
        .from("classes")
        .select(
          "id, institute_id, title, subject, monthly_fee, day_of_week, start_time, end_time, institutes(name), classrooms(name_or_number)"
        )
        .eq("teacher_id", userId)
        .eq("is_active", true)
        .order("day_of_week", { ascending: true }),
    ]);

  const classIds = (classes ?? []).map((c) => c.id);
  const [{ data: enrollments }, { data: payments }] =
    classIds.length > 0
      ? await Promise.all([
          supabase
            .from("enrollments")
            .select("class_id")
            .in("class_id", classIds)
            .eq("status", "active"),
          supabase
            .from("fee_payments")
            .select("class_id, amount, status")
            .in("class_id", classIds)
            .eq("billing_month", billingMonth)
            .eq("status", "paid"),
        ])
      : [{ data: [] }, { data: [] }];

  const mappedAffiliations = (affiliations ?? [])
    .map((a) => {
      const inst = a.institutes as { id?: string; name?: string } | null;
      if (!inst?.id || !inst?.name) return null;
      return {
        id: inst.id,
        name: inst.name,
        status: a.status as "active" | "pending",
      };
    })
    .filter((x): x is { id: string; name: string; status: "active" | "pending" } =>
      Boolean(x)
    );

  const mappedClasses = (classes ?? []).map((c) => ({
    id: c.id,
    institute_id: c.institute_id,
    institute_name:
      (c.institutes as { name?: string } | null)?.name ?? "Institute",
    title: c.title,
    subject: c.subject,
    day_of_week: c.day_of_week,
    start_time: c.start_time,
    end_time: c.end_time,
    hall_name:
      (c.classrooms as { name_or_number?: string } | null)?.name_or_number ??
      "TBA",
    monthly_fee: Number(c.monthly_fee),
    enrolled_count: (enrollments ?? []).filter((e) => e.class_id === c.id)
      .length,
    collected_amount: (payments ?? [])
      .filter((p) => p.class_id === c.id)
      .reduce((s, p) => s + Number(p.amount), 0),
  }));

  return (
    <TeacherWorkspace
      teacherId={userId}
      affiliations={mappedAffiliations}
      allInstitutes={allInstitutes ?? []}
      classes={mappedClasses}
    />
  );
}
