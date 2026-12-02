import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { InstituteOnboarding } from "@/components/institute/institute-onboarding";
import { EventsFeed, type EventPostItem } from "@/components/shared/events-feed";

export const dynamic = "force-dynamic";

export default async function InstituteEventsPage() {
  const { userId } = await requireRole("institute_admin");
  const supabase = await createClient();

  const { data: institute } = await supabase
    .from("institutes")
    .select("id, name")
    .eq("admin_id", userId)
    .single();

  if (!institute) return <InstituteOnboarding adminId={userId} />;

  const { data: rows, error } = await supabase
    .from("institute_events")
    .select("*")
    .eq("institute_id", institute.id)
    .order("created_at", { ascending: false });

  const events: EventPostItem[] = (rows ?? []).map((r) => ({
    id: r.id,
    institute_id: r.institute_id,
    institute_name: institute.name,
    title: r.title,
    content: r.content,
    event_date: r.event_date,
    event_time: r.event_time,
    location: r.location,
    category: r.category,
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));

  return (
    <EventsFeed
      canManage={true}
      instituteId={institute.id}
      instituteName={institute.name}
      events={events}
      tableMissing={Boolean(error?.message.includes("schema cache"))}
    />
  );
}
