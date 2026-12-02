import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { EventsFeed, type EventPostItem } from "@/components/shared/events-feed";

export const dynamic = "force-dynamic";

export default async function TeacherEventsPage() {
  const { userId } = await requireRole("teacher");
  const supabase = await createClient();

  const { data: affiliations } = await supabase
    .from("institute_teachers")
    .select("institute_id")
    .eq("teacher_id", userId)
    .eq("status", "active");

  const instIds = (affiliations ?? []).map((a) => a.institute_id);

  let events: EventPostItem[] = [];
  let tableMissing = false;

  if (instIds.length > 0) {
    const { data: rows, error } = await supabase
      .from("institute_events")
      .select("*, institutes(name)")
      .in("institute_id", instIds)
      .order("created_at", { ascending: false });

    if (error?.message.includes("schema cache")) tableMissing = true;
    events = (rows ?? []).map((r) => ({
      id: r.id,
      institute_id: r.institute_id,
      institute_name:
        (r.institutes as { name?: string } | null)?.name ?? "Institute",
      title: r.title,
      content: r.content,
      event_date: r.event_date,
      event_time: r.event_time,
      location: r.location,
      category: r.category,
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));
  }

  return (
    <EventsFeed
      canManage={false}
      events={events}
      tableMissing={tableMissing}
    />
  );
}
