import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { isGoldenEmail } from "@/lib/golden";
import { slugify } from "@/lib/utils";

async function requireGoldenAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized", status: 401 as const };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const role = isGoldenEmail(user.email)
    ? "golden_admin"
    : profile?.role ?? user.user_metadata?.role;
  if (role !== "golden_admin") {
    return { error: "Forbidden: Golden Portal access only", status: 403 as const };
  }

  let db = supabase;
  try {
    db = createAdminClient();
  } catch {
    // Fallback
  }

  return { user, db };
}

export async function POST(req: Request) {
  try {
    const auth = await requireGoldenAdmin();
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { user, db } = auth;
    const body = await req.json();
    const action = body?.action as string;

    if (action === "create_institute") {
      const name = String(body.name ?? "").trim();
      const address = String(body.address ?? "").trim() || null;
      const contactInfo = String(body.contactInfo ?? "").trim() || null;
      const adminId = String(body.adminId || user.id);
      if (name.length < 2) {
        return NextResponse.json({ error: "Institute name required" }, { status: 400 });
      }
      const slug = `${slugify(name) || "institute"}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const { data, error } = await db
        .from("institutes")
        .insert({
          admin_id: adminId,
          name,
          slug,
          address,
          contact_info: contactInfo,
        })
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      const halls = Number(body.classroomCount ?? 2);
      if (halls > 0) {
        await db.from("classrooms").insert(
          Array.from({ length: Math.min(halls, 20) }, (_, i) => ({
            institute_id: data.id,
            name_or_number: `Hall ${String(i + 1).padStart(2, "0")}`,
            max_capacity: 50,
            facilities: ["Projector", "Whiteboard"],
            is_active: true,
          }))
        );
      }
      return NextResponse.json({ ok: true, institute: data });
    }

    if (action === "update_institute") {
      const { error } = await db
        .from("institutes")
        .update({
          name: String(body.name ?? "").trim(),
          address: String(body.address ?? "").trim() || null,
          contact_info: String(body.contactInfo ?? "").trim() || null,
        })
        .eq("id", body.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "delete_institute") {
      const { error } = await db.from("institutes").delete().eq("id", body.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "update_user") {
      const targetId = String(body.userId ?? "");
      const cleanName = String(body.fullName ?? "").trim();
      const cleanEmail = String(body.email ?? "").trim().toLowerCase();
      const cleanPhone = String(body.phone ?? "").trim() || null;
      const cleanSubject = String(body.subject ?? "").trim() || null;
      const cleanGuardian = String(body.guardianContact ?? "").trim() || null;

      try {
        const admin = createAdminClient();
        await admin.auth.admin.updateUserById(targetId, {
          email: cleanEmail,
          email_confirm: true,
          user_metadata: {
            full_name: cleanName,
            phone: cleanPhone,
            subject: cleanSubject,
            guardian_contact: cleanGuardian,
          },
        });
      } catch {
        // Proceed with profiles table update
      }

      const { error: pErr } = await db
        .from("profiles")
        .update({
          full_name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          subject: cleanSubject,
        })
        .eq("id", targetId);

      if (pErr) return NextResponse.json({ error: pErr.message }, { status: 400 });

      if (body.guardianContact !== undefined) {
        await db
          .from("students")
          .update({ guardian_contact: cleanGuardian })
          .eq("id", targetId);
      }

      return NextResponse.json({ ok: true });
    }

    if (action === "delete_user") {
      const targetId = String(body.userId ?? "");
      try {
        const admin = createAdminClient();
        const { error } = await admin.auth.admin.deleteUser(targetId);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      } catch {
        const { error } = await db.from("profiles").delete().eq("id", targetId);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "assign_teacher") {
      const { error } = await db.from("institute_teachers").upsert(
        {
          institute_id: body.instituteId,
          teacher_id: body.teacherId,
          status: "active",
        },
        { onConflict: "institute_id,teacher_id" }
      );
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "remove_teacher_affiliation") {
      const { error } = await db
        .from("institute_teachers")
        .delete()
        .eq("id", body.affiliationId);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "enroll_student") {
      const { data: cls } = await db
        .from("classes")
        .select("institute_id")
        .eq("id", body.classId)
        .single();
      if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

      await db
        .from("students")
        .upsert({ id: body.studentId }, { onConflict: "id", ignoreDuplicates: true });

      const { error } = await db.from("enrollments").upsert(
        {
          student_id: body.studentId,
          class_id: body.classId,
          institute_id: cls.institute_id,
          status: "active",
        },
        { onConflict: "student_id,class_id" }
      );
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "remove_student_enrollment") {
      const { error } = await db
        .from("enrollments")
        .delete()
        .eq("id", body.enrollmentId);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "update_enrollment") {
      const { error } = await db
        .from("enrollments")
        .update({
          status: body.status,
          is_free_card: Boolean(body.isFreeCard),
        })
        .eq("id", body.enrollmentId);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "create_classroom") {
      const { error } = await db.from("classrooms").insert({
        institute_id: body.instituteId,
        name_or_number: String(body.nameOrNumber ?? "").trim(),
        max_capacity: Number(body.maxCapacity ?? 40),
        facilities: String(body.facilities ?? "")
          .split(",")
          .map((s: string) => s.trim())
          .filter(Boolean),
        is_active: true,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "update_classroom") {
      const { error } = await db
        .from("classrooms")
        .update({
          name_or_number: String(body.nameOrNumber ?? "").trim(),
          max_capacity: Number(body.maxCapacity ?? 40),
          facilities: String(body.facilities ?? "")
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean),
        })
        .eq("id", body.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "delete_classroom") {
      const { error } = await db.from("classrooms").delete().eq("id", body.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "create_class") {
      const start = String(body.startTime ?? "08:30");
      const end = String(body.endTime ?? "10:30");
      const { error } = await db.from("classes").insert({
        institute_id: body.instituteId,
        teacher_id: body.teacherId,
        classroom_id: body.classroomId || null,
        title: String(body.title ?? "").trim(),
        subject: String(body.subject ?? "").trim(),
        monthly_fee: Number(body.monthlyFee ?? 0),
        day_of_week: Number(body.dayOfWeek ?? 6),
        start_time: start.length === 5 ? `${start}:00` : start,
        end_time: end.length === 5 ? `${end}:00` : end,
        is_active: true,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "update_class") {
      const start = String(body.startTime ?? "08:30");
      const end = String(body.endTime ?? "10:30");
      const { error } = await db
        .from("classes")
        .update({
          title: String(body.title ?? "").trim(),
          subject: String(body.subject ?? "").trim(),
          teacher_id: body.teacherId,
          classroom_id: body.classroomId || null,
          monthly_fee: Number(body.monthlyFee ?? 0),
          day_of_week: Number(body.dayOfWeek ?? 6),
          start_time: start.length === 5 ? `${start}:00` : start,
          end_time: end.length === 5 ? `${end}:00` : end,
        })
        .eq("id", body.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === "delete_class") {
      const { error } = await db.from("classes").delete().eq("id", body.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Golden Portal action failed" },
      { status: 500 }
    );
  }
}
