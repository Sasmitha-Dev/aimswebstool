import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";

const bodySchema = z.object({
  instituteId: z.string().uuid(),
  email: z.string().email(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid teacher email" }, { status: 400 });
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

    const { data: teacher } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("email", parsed.data.email.toLowerCase())
      .eq("role", "teacher")
      .single();

    if (!teacher) {
      return NextResponse.json(
        { error: `No teacher account found with email ${parsed.data.email}` },
        { status: 404 }
      );
    }

    const { error: upsertErr } = await supabase
      .from("institute_teachers")
      .upsert(
        {
          institute_id: parsed.data.instituteId,
          teacher_id: teacher.id,
          status: "active",
        },
        { onConflict: "institute_id,teacher_id" }
      );

    if (upsertErr) {
      return NextResponse.json({ error: upsertErr.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, teacherName: teacher.full_name });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
