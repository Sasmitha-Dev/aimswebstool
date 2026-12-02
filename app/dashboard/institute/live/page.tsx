import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { InstituteOnboarding } from "@/components/institute/institute-onboarding";
import { LiveLocator, type LiveClassItem } from "@/components/institute/live-locator";

export const dynamic = "force-dynamic";

export default async function InstituteLivePage() {
  const { userId } = await requireRole("institute_admin");
  const supabase = await createClient();

  const { data: institute } = await supabase
    .from("institutes")
    .select("id, name")
    .eq("admin_id", userId)
    .single();

  if (!institute) return <InstituteOnboarding adminId={userId} />;

  const { data: classes } = await supabase
    .from("classes")
    .select(
      "id, title, subject, day_of_week, start_time, end_time, profiles(full_name), classrooms(name_or_number)"
    )
    .eq("institute_id", institute.id)
    .eq("is_active", true)
    .order("day_of_week")
    .order("start_time");

  const mapped: LiveClassItem[] = (classes ?? []).map((c) => ({
    id: c.id,
    title: c.title,
    subject: c.subject,
    dayOfWeek: c.day_of_week,
    startTime: c.start_time,
    endTime: c.end_time,
    teacherName:
      (c.profiles as { full_name?: string } | null)?.full_name ?? "Teacher",
    hallName:
      (c.classrooms as { name_or_number?: string } | null)?.name_or_number ??
      "Hall TBA",
  }));

  return (
    <LiveLocator
      instituteId={institute.id}
      instituteName={institute.name}
      classes={mapped}
    />
  );
}
