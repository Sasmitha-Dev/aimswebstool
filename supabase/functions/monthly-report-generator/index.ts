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

    const body = await req.json().catch(() => ({}));
    const now = new Date();

    // If triggered by pg_cron on days 28-31, only run on the actual last day of the month unless forced
    if (body?.source === "pg_cron" && !body?.force) {
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);
      if (tomorrow.getDate() !== 1) {
        return new Response(
          JSON.stringify({ skipped: true, reason: "Not last day of month" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const reportMonth =
      body?.report_month ??
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const monthStart = `${reportMonth}-01`;
    const [yr, mo] = reportMonth.split("-").map(Number);
    const nextMonthDate = new Date(yr, mo, 1);
    const monthEnd = nextMonthDate.toISOString().slice(0, 10);

    // Fetch institutes (optionally filtered to one institute_id)
    let instQuery = supabase.from("institutes").select("id, name");
    if (body?.institute_id) {
      instQuery = instQuery.eq("id", body.institute_id);
    }
    const { data: institutes, error: instErr } = await instQuery;
    if (instErr) throw instErr;

    const results = [];

    for (const inst of institutes ?? []) {
      const { data: classes } = await supabase
        .from("classes")
        .select("id, title, subject, monthly_fee")
        .eq("institute_id", inst.id)
        .eq("is_active", true);

      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("student_id, class_id, is_free_card, status")
        .eq("institute_id", inst.id)
        .eq("status", "active");

      const { data: payments } = await supabase
        .from("fee_payments")
        .select("class_id, amount, status")
        .eq("institute_id", inst.id)
        .eq("billing_month", reportMonth);

      const { data: attendance } = await supabase
        .from("attendance")
        .select("class_id, status")
        .eq("institute_id", inst.id)
        .gte("date", monthStart)
        .lt("date", monthEnd);

      const uniqueStudents = new Set((enrollments ?? []).map((e) => e.student_id));
      const freeCardCount = (enrollments ?? []).filter((e) => e.is_free_card).length;

      let totalRevenue = 0;
      let totalUnpaid = 0;

      for (const p of payments ?? []) {
        if (p.status === "paid") totalRevenue += Number(p.amount);
        if (p.status === "unpaid") totalUnpaid += Number(p.amount);
      }

      const totalAttendanceCount = (attendance ?? []).length;
      const presentCount = (attendance ?? []).filter(
        (a) => a.status === "present" || a.status === "late"
      ).length;
      const totalAttendanceRate =
        totalAttendanceCount > 0
          ? Math.round((presentCount / totalAttendanceCount) * 10000) / 100
          : 0;

      const classBreakdown = (classes ?? []).map((cls) => {
        const clsEnrollments = (enrollments ?? []).filter((e) => e.class_id === cls.id);
        const clsPayments = (payments ?? []).filter((p) => p.class_id === cls.id);
        const clsAttendance = (attendance ?? []).filter((a) => a.class_id === cls.id);

        const collected = clsPayments
          .filter((p) => p.status === "paid")
          .reduce((sum, p) => sum + Number(p.amount), 0);
        const unpaid = clsPayments
          .filter((p) => p.status === "unpaid")
          .reduce((sum, p) => sum + Number(p.amount), 0);
        const clsPresent = clsAttendance.filter(
          (a) => a.status === "present" || a.status === "late"
        ).length;

        return {
          class_id: cls.id,
          title: cls.title,
          subject: cls.subject,
          enrolled: clsEnrollments.length,
          collected,
          unpaid,
          attendance_rate:
            clsAttendance.length > 0
              ? Math.round((clsPresent / clsAttendance.length) * 10000) / 100
              : 0,
        };
      });

      const { data: report, error: upsertErr } = await supabase
        .from("monthly_reports")
        .upsert(
          {
            institute_id: inst.id,
            report_month: reportMonth,
            total_revenue: totalRevenue,
            total_attendance_rate: totalAttendanceRate,
            active_students: uniqueStudents.size,
            report_payload: {
              unpaid_balance: totalUnpaid,
              free_card_count: freeCardCount,
              class_breakdown: classBreakdown,
            },
            generated_at: new Date().toISOString(),
          },
          { onConflict: "institute_id,report_month" }
        )
        .select()
        .single();

      if (upsertErr) throw upsertErr;
      results.push(report);
    }

    return new Response(
      JSON.stringify({ ok: true, report_month: reportMonth, count: results.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
