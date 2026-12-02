import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const now = new Date();
    const dayOfWeek = now.getDay();
    const todayDate = now.toISOString().slice(0, 10);

    // Window: classes starting between 45 and 75 minutes from now
    const minTarget = new Date(now.getTime() + 45 * 60 * 1000);
    const maxTarget = new Date(now.getTime() + 75 * 60 * 1000);
    const minTime = minTarget.toTimeString().slice(0, 8);
    const maxTime = maxTarget.toTimeString().slice(0, 8);

    const { data: upcomingClasses, error: clsErr } = await supabase
      .from("classes")
      .select(`
        id,
        title,
        subject,
        start_time,
        institutes(name),
        classrooms(name_or_number)
      `)
      .eq("is_active", true)
      .eq("day_of_week", dayOfWeek)
      .gte("start_time", minTime)
      .lte("start_time", maxTime);

    if (clsErr) throw clsErr;

    let dispatched = 0;

    for (const cls of upcomingClasses ?? []) {
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("student_id")
        .eq("class_id", cls.id)
        .eq("status", "active");

      const instName = (cls.institutes as { name?: string } | null)?.name ?? "Institute";
      const hallName =
        (cls.classrooms as { name_or_number?: string } | null)?.name_or_number ?? "TBA";

      const rows = (enrollments ?? []).map((e) => ({
        student_id: e.student_id,
        class_id: cls.id,
        reminder_date: todayDate,
        message: `Reminder: "${cls.title}" (${cls.subject}) starts in ~1 hour at ${cls.start_time.slice(
          0,
          5
        )} in ${hallName} at ${instName}.`,
      }));

      if (rows.length > 0) {
        const { error: remErr } = await supabase
          .from("class_reminders")
          .upsert(rows, { onConflict: "student_id,class_id,reminder_date", ignoreDuplicates: true });
        if (!remErr) dispatched += rows.length;
      }
    }

    return new Response(
      JSON.stringify({ ok: true, checked_classes: (upcomingClasses ?? []).length, dispatched }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
