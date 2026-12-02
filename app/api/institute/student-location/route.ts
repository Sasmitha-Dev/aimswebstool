import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

const bodySchema = z.object({
  instituteId: z.string().uuid(),
  identifier: z.string().min(2),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid AIMS ID or student email" },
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
      // Fallback to authenticated user client
    }

    const raw = parsed.data.identifier.trim();
    const isToken = raw.toUpperCase().startsWith("AIMS-");

    let studentId: string | null = null;
    let studentProfile: {
      fullName: string;
      email: string;
      phone: string | null;
      qrCodeToken: string;
    } | null = null;

    if (isToken) {
      const { data: stu } = await db
        .from("students")
        .select("id, qr_code_token, profiles(full_name, email, phone)")
        .eq("qr_code_token", raw.toUpperCase())
        .single();
      if (stu) {
        const p = stu.profiles as {
          full_name?: string;
          email?: string;
          phone?: string | null;
        } | null;
        studentId = stu.id;
        studentProfile = {
          fullName: p?.full_name ?? "Student",
          email: p?.email ?? "",
          phone: p?.phone ?? null,
          qrCodeToken: stu.qr_code_token,
        };
      }
    } else {
      const { data: prof } = await db
        .from("profiles")
        .select("id, full_name, email, phone")
        .ilike("email", raw)
        .eq("role", "student")
        .single();
      if (prof) {
        const { data: stu } = await db
          .from("students")
          .select("qr_code_token")
          .eq("id", prof.id)
          .single();
        studentId = prof.id;
        studentProfile = {
          fullName: prof.full_name,
          email: prof.email,
          phone: prof.phone,
          qrCodeToken: stu?.qr_code_token ?? "—",
        };
      }
    }

    if (!studentId || !studentProfile) {
      return NextResponse.json(
        { error: `No student found matching "${raw}".` },
        { status: 404 }
      );
    }

    const { data: enrollments } = await db
      .from("enrollments")
      .select(
        "id, classes(id, title, subject, day_of_week, start_time, end_time, profiles(full_name), classrooms(name_or_number))"
      )
      .eq("student_id", studentId)
      .eq("institute_id", parsed.data.instituteId)
      .eq("status", "active");

    const classes = (enrollments ?? [])
      .map((e) => {
        const c = e.classes as unknown as {
          id: string;
          title: string;
          subject: string;
          day_of_week: number;
          start_time: string;
          end_time: string;
          profiles?: { full_name?: string } | null;
          classrooms?: { name_or_number?: string } | null;
        } | null;
        if (!c) return null;
        return {
          id: c.id,
          title: c.title,
          subject: c.subject,
          dayOfWeek: c.day_of_week,
          startTime: c.start_time,
          endTime: c.end_time,
          teacherName: c.profiles?.full_name ?? "Teacher",
          hallName: c.classrooms?.name_or_number ?? "Hall TBA",
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return NextResponse.json({
      student: {
        ...studentProfile,
        classes,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lookup failed" },
      { status: 500 }
    );
  }
}
