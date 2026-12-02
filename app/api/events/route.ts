import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

const createSchema = z.object({
  instituteId: z.string().uuid(),
  title: z.string().min(3, "Event title is required"),
  content: z.string().min(5, "Event details are required"),
  eventDate: z.string().optional().nullable(),
  eventTime: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  category: z.string().optional(),
});

const updateSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(3, "Event title is required"),
  content: z.string().min(5, "Event details are required"),
  eventDate: z.string().optional().nullable(),
  eventTime: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  category: z.string().optional(),
});

function normalizeTime(t?: string | null): string | null {
  if (!t || !t.trim()) return null;
  const clean = t.trim();
  return clean.length === 5 ? `${clean}:00` : clean;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid event data" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: inst } = await supabase
      .from("institutes")
      .select("id")
      .eq("id", parsed.data.instituteId)
      .eq("admin_id", user.id)
      .single();

    if (!inst) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    let db = supabase;
    try {
      db = createAdminClient();
    } catch {
      // Fallback to authenticated client
    }

    const { data, error } = await db
      .from("institute_events")
      .insert({
        institute_id: parsed.data.instituteId,
        author_id: user.id,
        title: parsed.data.title.trim(),
        content: parsed.data.content.trim(),
        event_date: parsed.data.eventDate || null,
        event_time: normalizeTime(parsed.data.eventTime),
        location: parsed.data.location?.trim() || null,
        category: parsed.data.category?.trim() || "Special Event",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, event: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post event" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update data" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let db = supabase;
    try {
      db = createAdminClient();
    } catch {
      // Fallback
    }

    const { data: existing } = await db
      .from("institute_events")
      .select("id, institutes(admin_id)")
      .eq("id", parsed.data.id)
      .single();

    const adminId = (existing?.institutes as { admin_id?: string } | null)?.admin_id;
    if (!existing || adminId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { data, error } = await db
      .from("institute_events")
      .update({
        title: parsed.data.title.trim(),
        content: parsed.data.content.trim(),
        event_date: parsed.data.eventDate || null,
        event_time: normalizeTime(parsed.data.eventTime),
        location: parsed.data.location?.trim() || null,
        category: parsed.data.category?.trim() || "Special Event",
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, event: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update event" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing event id" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let db = supabase;
    try {
      db = createAdminClient();
    } catch {
      // Fallback
    }

    const { data: existing } = await db
      .from("institute_events")
      .select("id, institutes(admin_id)")
      .eq("id", id)
      .single();

    const adminId = (existing?.institutes as { admin_id?: string } | null)?.admin_id;
    if (!existing || adminId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { error } = await db.from("institute_events").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to remove event" },
      { status: 500 }
    );
  }
}
