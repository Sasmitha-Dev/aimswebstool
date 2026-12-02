import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { InstituteOnboarding } from "@/components/institute/institute-onboarding";
import { ClassroomsManager } from "@/components/institute/classrooms-manager";

export default async function InstituteClassroomsPage() {
  const { userId } = await requireRole("institute_admin");
  const supabase = await createClient();

  const { data: institute } = await supabase
    .from("institutes")
    .select("id")
    .eq("admin_id", userId)
    .single();

  if (!institute) return <InstituteOnboarding adminId={userId} />;

  const [{ data: classrooms }, { data: classes }, { data: bookings }] =
    await Promise.all([
      supabase
        .from("classrooms")
        .select("*")
        .eq("institute_id", institute.id)
        .order("name_or_number", { ascending: true }),
      supabase
        .from("classes")
        .select("id, classroom_id, title, day_of_week, start_time, end_time, profiles(full_name)")
        .eq("institute_id", institute.id)
        .eq("is_active", true),
      supabase
        .from("hall_bookings")
        .select("*")
        .eq("institute_id", institute.id)
        .gte("booking_date", new Date().toISOString().slice(0, 10))
        .order("booking_date", { ascending: true }),
    ]);

  const scheduled = (classes ?? []).map((c) => ({
    id: c.id,
    classroom_id: c.classroom_id,
    title: c.title,
    day_of_week: c.day_of_week,
    start_time: c.start_time,
    end_time: c.end_time,
    teacher_name:
      (c.profiles as { full_name?: string } | null)?.full_name ?? "Teacher",
  }));

  return (
    <ClassroomsManager
      instituteId={institute.id}
      classrooms={classrooms ?? []}
      scheduledClasses={scheduled}
      bookings={bookings ?? []}
    />
  );
}
