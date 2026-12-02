import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

const bodySchema = z.object({
  instituteId: z.string().uuid(),
  classId: z.string().uuid(),
  identifier: z.string().min(3),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify caller owns this institute
    const { data: inst } = await supabase
      .from("institutes")
      .select("id")
      .eq("id", parsed.data.instituteId)
      .eq("admin_id", user.id)
      .single();

    if (!inst) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { identifier, classId, instituteId } = parsed.data;
    const isToken = identifier.toUpperCase().startsWith("AIMS-");

    let studentId: string | null = null;
    let studentName = "Student";

    // Try admin client first if service key is configured, otherwise fallback to user session
    try {
      const admin = createAdminClient();
      if (isToken) {
        const { data: stu } = await admin
          .from("students")
          .select("id, profiles(full_name)")
          .eq("qr_code_token", identifier.toUpperCase())
          .single();
        if (stu) {
          studentId = stu.id;
          studentName =
            (stu.profiles as { full_name?: string } | null)?.full_name ??
            "Student";
        }
      } else {
        const { data: prof } = await admin
          .from("profiles")
          .select("id, full_name, role")
          .eq("email", identifier.toLowerCase())
          .eq("role", "student")
          .single();
        if (prof) {
          studentId = prof.id;
          studentName = prof.full_name;
        }
      }
    } catch {
      return NextResponse.json(
        {
          error:
            "Server lookup requires SUPABASE_SERVICE_ROLE_KEY in .env.local, or ask the student to enroll from their Student Portal.",
        },
        { status: 500 }
      );
    }

    if (!studentId) {
      return NextResponse.json(
        { error: `No registered student found matching "${identifier}".` },
        { status: 404 }
      );
    }

    const { error: enrollErr } = await supabase.from("enrollments").upsert(
      {
        student_id: studentId,
        class_id: classId,
        institute_id: instituteId,
        status: "active",
      },
      { onConflict: "student_id,class_id" }
    );

    if (enrollErr) {
      return NextResponse.json({ error: enrollErr.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, studentId, studentName });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
