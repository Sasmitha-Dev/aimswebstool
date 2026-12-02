import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { formatTime12h, getDayName } from "@/lib/utils";

const bodySchema = z.object({
  classId: z.string().uuid(),
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().min(4),
  endTime: z.string().min(4),
  classroomId: z.string().uuid().nullable().optional(),
});

function normalizeTime(t: string): string {
  return t.length === 5 ? `${t}:00` : t;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid class schedule data" },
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
      // Fallback to authenticated user client
    }

    const { data: existing, error: clsErr } = await db
      .from("classes")
      .select(
        "id, institute_id, teacher_id, classroom_id, title, subject, day_of_week, start_time, end_time, institutes(admin_id, name), classrooms(name_or_number)"
      )
      .eq("id", parsed.data.classId)
      .single();

    if (clsErr || !existing) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    const instAdminId = (existing.institutes as { admin_id?: string } | null)?.admin_id;
    const isAdmin = instAdminId === user.id;
    const isTeacher = existing.teacher_id === user.id;

    if (!isAdmin && !isTeacher) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const nextStart = normalizeTime(parsed.data.startTime);
    const nextEnd = normalizeTime(parsed.data.endTime);
    if (nextEnd <= nextStart) {
      return NextResponse.json(
        { error: "End time must be after start time" },
        { status: 400 }
      );
    }

    const nextClassroomId =
      parsed.data.classroomId !== undefined
        ? parsed.data.classroomId
        : existing.classroom_id;

    // Prevent two classes in the same institute & hall from overlapping on the same day & time
    if (nextClassroomId) {
      const { data: sameHallClasses } = await db
        .from("classes")
        .select("id, title, start_time, end_time")
        .eq("institute_id", existing.institute_id)
        .eq("classroom_id", nextClassroomId)
        .eq("day_of_week", parsed.data.dayOfWeek)
        .eq("is_active", true)
        .neq("id", existing.id);

      const conflict = (sameHallClasses ?? []).find(
        (c) => nextStart < c.end_time && nextEnd > c.start_time
      );

      if (conflict) {
        return NextResponse.json(
          {
            error: `Hall conflict: "${conflict.title}" is already scheduled in this hall on ${getDayName(
              parsed.data.dayOfWeek
            )} (${formatTime12h(conflict.start_time)} – ${formatTime12h(
              conflict.end_time
            )}). Please change the day, time, or hall.`,
          },
          { status: 409 }
        );
      }
    }

    const { error: updateErr } = await db
      .from("classes")
      .update({
        day_of_week: parsed.data.dayOfWeek,
        start_time: nextStart,
        end_time: nextEnd,
        classroom_id: nextClassroomId,
      })
      .eq("id", existing.id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }

    let nextHallName = "Hall TBA";
    if (nextClassroomId) {
      const { data: hall } = await db
        .from("classrooms")
        .select("name_or_number")
        .eq("id", nextClassroomId)
        .single();
      if (hall?.name_or_number) nextHallName = hall.name_or_number;
    }

    const { data: actorProfile } = await db
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .single();

    const actorName = actorProfile?.full_name ?? (isAdmin ? "Institute Admin" : "Teacher");
    const instName =
      (existing.institutes as { name?: string } | null)?.name ?? "Institute";

    const noticeTitle = `Schedule Updated: ${existing.title}`;
    const noticeContent = `${actorName} updated "${existing.title}" (${existing.subject}) at ${instName} to ${getDayName(
      parsed.data.dayOfWeek
    )}, ${formatTime12h(nextStart)} – ${formatTime12h(
      nextEnd
    )} in ${nextHallName}.`;

    await db.from("notices").insert({
      sender_id: user.id,
      institute_id: existing.institute_id,
      class_id: existing.id,
      target_audience: "class_students",
      title: noticeTitle,
      content: noticeContent,
    });

    return NextResponse.json({ ok: true, noticeTitle });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
