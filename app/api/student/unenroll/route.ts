import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

const bodySchema = z.object({
  enrollmentId: z.string().uuid(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid enrollment ID" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Try admin client first (bypasses missing DELETE RLS policy if schema.sql wasn't re-run)
    // while strictly enforcing student_id === user.id in the query
    let db = supabase;
    try {
      db = createAdminClient();
    } catch {
      // Fallback to authenticated client
    }

    const { data, error } = await db
      .from("enrollments")
      .delete()
      .eq("id", parsed.data.enrollmentId)
      .eq("student_id", user.id)
      .select("id");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        {
          error:
            "Unable to remove enrollment. Please run the DELETE RLS policy in supabase/schema.sql or configure SUPABASE_SERVICE_ROLE_KEY.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to remove class" },
      { status: 500 }
    );
  }
}
