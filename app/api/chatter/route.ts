import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { formatCurrency, formatTime12h, getCurrentBillingMonth, getDayName } from "@/lib/utils";

const reqSchema = z.object({
  message: z.string().min(1).max(500),
});

interface ChatterLink {
  label: string;
  href: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = reqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a message" }, { status: 400 });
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
      // Fallback to authenticated client
    }

    const { data: profile } = await db
      .from("profiles")
      .select("role, full_name")
      .eq("id", user.id)
      .single();

    const role = (profile?.role ?? user.user_metadata?.role ?? "student") as
      | "institute_admin"
      | "teacher"
      | "student";

    const rawMsg = parsed.data.message.trim();
    const q = rawMsg.toLowerCase();
    const billingMonth = getCurrentBillingMonth();
    const now = new Date();
    const currentDow = now.getDay();
    const currentTime = now.toTimeString().slice(0, 8);

    // Determine scope
    let instituteId: string | null = null;
    let allowedClassIds: string[] = [];

    if (role === "institute_admin") {
      const { data: inst } = await db
        .from("institutes")
        .select("id, name")
        .eq("admin_id", user.id)
        .single();
      instituteId = inst?.id ?? null;
      if (instituteId) {
        const { data: cls } = await db
          .from("classes")
          .select("id")
          .eq("institute_id", instituteId);
        allowedClassIds = (cls ?? []).map((c) => c.id);
      }
    } else if (role === "teacher") {
      const { data: cls } = await db
        .from("classes")
        .select("id")
        .eq("teacher_id", user.id);
      allowedClassIds = (cls ?? []).map((c) => c.id);
    } else {
      const { data: ens } = await db
        .from("enrollments")
        .select("class_id")
        .eq("student_id", user.id)
        .eq("status", "active");
      allowedClassIds = (ens ?? []).map((e) => e.class_id);
    }

    // Extract clean search term by stripping common conversational words
    const stopWords = [
      "find",
      "search",
      "show",
      "get",
      "me",
      "for",
      "about",
      "student",
      "students",
      "teacher",
      "teachers",
      "class",
      "classes",
      "progress",
      "summary",
      "report",
      "status",
      "where",
      "is",
      "are",
      "the",
      "a",
      "an",
      "of",
      "my",
      "all",
      "list",
      "who",
      "teaches",
    ];
    const searchTokens = q
      .replace(/[^\w\s@.-]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 1 && !stopWords.includes(w));
    const searchTerm = searchTokens.join(" ");

    const links: ChatterLink[] = [];

    // 1. STUDENT PROGRESS SUMMARY INTENT
    const wantsProgress =
      q.includes("progress") ||
      q.includes("summary") ||
      q.includes("report") ||
      q.includes("marks") ||
      q.includes("grade") ||
      q.includes("fee") ||
      q.includes("attendance");

    if (wantsProgress && role === "student") {
      const [{ data: enrollments }, { data: fees }, { data: attendance }, { data: results }] =
        await Promise.all([
          db
            .from("enrollments")
            .select("class_id, is_free_card, status, classes(title)")
            .eq("student_id", user.id),
          db
            .from("fee_payments")
            .select("class_id, status")
            .eq("student_id", user.id)
            .eq("billing_month", billingMonth),
          db
            .from("attendance")
            .select("status")
            .eq("student_id", user.id),
          db
            .from("exam_results")
            .select("marks, grade, is_published, exams(title, max_marks)")
            .eq("student_id", user.id)
            .eq("is_published", true),
        ]);

      const totalAtt = (attendance ?? []).length;
      const presentAtt = (attendance ?? []).filter(
        (a) => a.status === "present" || a.status === "late"
      ).length;
      const attRate = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 0;

      const paidCount = (fees ?? []).filter((f) => f.status === "paid").length;
      const freeCount = (enrollments ?? []).filter((e) => e.is_free_card).length;
      const unpaidCount = Math.max(
        0,
        (enrollments ?? []).length - paidCount - freeCount
      );

      const examLines = (results ?? [])
        .slice(0, 4)
        .map((r) => {
          const ex = r.exams as { title?: string; max_marks?: number } | null;
          return `• ${ex?.title ?? "Exam"}: ${r.marks}/${ex?.max_marks ?? 100} (${
            r.grade ?? "—"
          })`;
        })
        .join("\n");

      return NextResponse.json({
        reply: `**Your Academic Progress Summary (${billingMonth})**\n• Enrolled Classes: ${(enrollments ?? []).length}\n• Attendance Rate: ${attRate}% (${presentAtt}/${totalAtt} check-ins)\n• Fee Status: ${paidCount} Paid, ${freeCount} Free Card, ${unpaidCount} Unpaid\n${
          examLines ? `\n**Recent Published Results:**\n${examLines}` : "\n• No published exam results yet."
        }`,
        links: [
          { label: "Open Results & Attendance", href: "/dashboard/student/results" },
          { label: "Open Fees & Receipts", href: "/dashboard/student/fees" },
        ],
      });
    }

    if (wantsProgress && (role === "institute_admin" || role === "teacher")) {
      if (allowedClassIds.length === 0) {
        return NextResponse.json({
          reply: "You don't have any active classes yet to inspect student progress.",
          links: [],
        });
      }

      const { data: enrollments } = await db
        .from("enrollments")
        .select("student_id, students(id, qr_code_token, profiles(full_name, email))")
        .in("class_id", allowedClassIds);

      const uniqueStudents = new Map<
        string,
        { id: string; name: string; email: string; token: string }
      >();
      for (const e of enrollments ?? []) {
        if (uniqueStudents.has(e.student_id)) continue;
        const s = e.students as {
          qr_code_token?: string;
          profiles?: { full_name?: string; email?: string } | null;
        } | null;
        uniqueStudents.set(e.student_id, {
          id: e.student_id,
          name: s?.profiles?.full_name ?? "Student",
          email: s?.profiles?.email ?? "",
          token: s?.qr_code_token ?? "",
        });
      }

      const allStudents = Array.from(uniqueStudents.values());
      const matched = searchTerm
        ? allStudents.filter(
            (s) =>
              s.name.toLowerCase().includes(searchTerm) ||
              s.email.toLowerCase().includes(searchTerm) ||
              s.token.toLowerCase().includes(searchTerm)
          )
        : allStudents.slice(0, 1);

      if (matched.length === 0) {
        return NextResponse.json({
          reply: `No enrolled student found matching "${searchTerm}". Try searching by full name, email, or AIMS ID.`,
          links: [
            {
              label: "Open Students & Progress",
              href:
                role === "institute_admin"
                  ? "/dashboard/institute/students"
                  : "/dashboard/teacher/students",
            },
          ],
        });
      }

      const target = matched[0];
      const [{ data: stuEn }, { data: stuFees }, { data: stuAtt }, { data: stuRes }] =
        await Promise.all([
          db
            .from("enrollments")
            .select("class_id, is_free_card, status, classes(title)")
            .eq("student_id", target.id)
            .in("class_id", allowedClassIds),
          db
            .from("fee_payments")
            .select("class_id, status")
            .eq("student_id", target.id)
            .in("class_id", allowedClassIds)
            .eq("billing_month", billingMonth),
          db
            .from("attendance")
            .select("status")
            .eq("student_id", target.id)
            .in("class_id", allowedClassIds),
          db
            .from("exam_results")
            .select("marks, grade, is_published, exams(title, max_marks, class_id)")
            .eq("student_id", target.id),
        ]);

      const scopedResults = (stuRes ?? []).filter((r) => {
        const ex = r.exams as { class_id?: string } | null;
        return ex?.class_id && allowedClassIds.includes(ex.class_id);
      });

      const attTotal = (stuAtt ?? []).length;
      const attPresent = (stuAtt ?? []).filter(
        (a) => a.status === "present" || a.status === "late"
      ).length;
      const attRate = attTotal > 0 ? Math.round((attPresent / attTotal) * 100) : 0;

      const classLines = (stuEn ?? []).map((en) => {
        const clsTitle =
          (en.classes as { title?: string } | null)?.title ?? "Class";
        const fee = (stuFees ?? []).find((f) => f.class_id === en.class_id);
        const feeLabel = en.is_free_card
          ? "Free Card"
          : fee?.status === "paid"
          ? "Paid"
          : "Unpaid";
        return `• ${clsTitle} — Admission: ${en.status} | Fee (${billingMonth}): ${feeLabel}`;
      });

      const resLines = scopedResults.slice(0, 3).map((r) => {
        const ex = r.exams as { title?: string; max_marks?: number } | null;
        return `• ${ex?.title ?? "Exam"}: ${r.marks}/${ex?.max_marks ?? 100} (${
          r.grade ?? "—"
        })`;
      });

      const progressPath =
        role === "institute_admin"
          ? `/dashboard/institute/students?studentId=${target.id}`
          : `/dashboard/teacher/students?studentId=${target.id}`;

      return NextResponse.json({
        reply: `**Progress Summary: ${target.name}** (${target.token})\n• Attendance: ${attRate}% (${attPresent}/${attTotal} check-ins)\n\n**Joined Classes & Fees:**\n${
          classLines.join("\n") || "• None"
        }${resLines.length ? `\n\n**Exam Results:**\n${resLines.join("\n")}` : ""}`,
        links: [{ label: `Inspect ${target.name}`, href: progressPath }],
      });
    }

    // 2. SEARCH STUDENTS INTENT (Admin / Teacher)
    if (
      (q.includes("student") || q.includes("aims-")) &&
      (role === "institute_admin" || role === "teacher")
    ) {
      const { data: enrollments } =
        allowedClassIds.length > 0
          ? await db
              .from("enrollments")
              .select("student_id, classes(title), students(qr_code_token, profiles(full_name, email))")
              .in("class_id", allowedClassIds)
          : { data: [] };

      const map = new Map<
        string,
        { id: string; name: string; email: string; token: string; classes: string[] }
      >();
      for (const e of enrollments ?? []) {
        const s = e.students as {
          qr_code_token?: string;
          profiles?: { full_name?: string; email?: string } | null;
        } | null;
        const clsTitle =
          (e.classes as { title?: string } | null)?.title ?? "Class";
        const existing = map.get(e.student_id);
        if (existing) {
          existing.classes.push(clsTitle);
        } else {
          map.set(e.student_id, {
            id: e.student_id,
            name: s?.profiles?.full_name ?? "Student",
            email: s?.profiles?.email ?? "",
            token: s?.qr_code_token ?? "",
            classes: [clsTitle],
          });
        }
      }

      const list = Array.from(map.values()).filter((s) =>
        !searchTerm
          ? true
          : s.name.toLowerCase().includes(searchTerm) ||
            s.email.toLowerCase().includes(searchTerm) ||
            s.token.toLowerCase().includes(searchTerm)
      );

      if (list.length === 0) {
        return NextResponse.json({
          reply: `No students found matching "${searchTerm || rawMsg}".`,
          links: [],
        });
      }

      const top = list.slice(0, 5);
      const lines = top.map(
        (s) =>
          `• **${s.name}** (${s.token}) — ${s.email} • Classes: ${s.classes.join(", ")}`
      );
      const basePath =
        role === "institute_admin"
          ? "/dashboard/institute/students"
          : "/dashboard/teacher/students";

      return NextResponse.json({
        reply: `Found **${list.length}** student(s):\n${lines.join("\n")}`,
        links: top.slice(0, 2).map((s) => ({
          label: `View ${s.name}'s Progress`,
          href: `${basePath}?studentId=${s.id}`,
        })),
      });
    }

    // 3. SEARCH TEACHERS INTENT
    if (q.includes("teacher") || q.includes("sir") || q.includes("madam") || q.includes("teaches")) {
      let teacherQuery = db
        .from("profiles")
        .select("id, full_name, email, subject")
        .eq("role", "teacher");

      const { data: teachers } = await teacherQuery;
      const filtered = (teachers ?? []).filter((t) =>
        !searchTerm
          ? true
          : t.full_name.toLowerCase().includes(searchTerm) ||
            (t.subject?.toLowerCase().includes(searchTerm) ?? false) ||
            t.email.toLowerCase().includes(searchTerm)
      );

      if (filtered.length === 0) {
        return NextResponse.json({
          reply: `No teachers found matching "${searchTerm || rawMsg}".`,
          links: [],
        });
      }

      const top = filtered.slice(0, 5);
      const lines = top.map(
        (t) =>
          `• **${t.full_name}**${t.subject ? ` (${t.subject})` : ""} — ${t.email}`
      );
      return NextResponse.json({
        reply: `Found **${filtered.length}** teacher(s):\n${lines.join("\n")}`,
        links:
          role === "institute_admin"
            ? [{ label: "Open Teachers & Timetables", href: "/dashboard/institute/teachers" }]
            : [{ label: "Browse Courses", href: "/courses" }],
      });
    }

    // 4. FIND CLASSES / LIVE NOW INTENT (Default smart search)
    const wantsLive = q.includes("live") || q.includes("now") || q.includes("active") || q.includes("today");

    let clsQuery = db
      .from("classes")
      .select(
        "id, title, subject, monthly_fee, day_of_week, start_time, end_time, institutes(name), profiles(full_name), classrooms(name_or_number)"
      )
      .eq("is_active", true);

    if (role === "institute_admin" && instituteId) {
      clsQuery = clsQuery.eq("institute_id", instituteId);
    } else if (role === "teacher") {
      clsQuery = clsQuery.eq("teacher_id", user.id);
    }

    const { data: classes } = await clsQuery.order("day_of_week").order("start_time");

    const matchingClasses = (classes ?? []).filter((c) => {
      const instName =
        (c.institutes as { name?: string } | null)?.name ?? "";
      const teacherName =
        (c.profiles as { full_name?: string } | null)?.full_name ?? "";
      const hallName =
        (c.classrooms as { name_or_number?: string } | null)?.name_or_number ?? "";

      if (wantsLive && (q.includes("live") || q.includes("now"))) {
        const isLive =
          c.day_of_week === currentDow &&
          currentTime >= c.start_time &&
          currentTime <= c.end_time;
        if (!isLive) return false;
      }

      if (!searchTerm || wantsLive) return true;

      return (
        c.title.toLowerCase().includes(searchTerm) ||
        c.subject.toLowerCase().includes(searchTerm) ||
        teacherName.toLowerCase().includes(searchTerm) ||
        instName.toLowerCase().includes(searchTerm) ||
        hallName.toLowerCase().includes(searchTerm) ||
        getDayName(c.day_of_week).toLowerCase().includes(searchTerm)
      );
    });

    if (matchingClasses.length === 0) {
      return NextResponse.json({
        reply: `I couldn't find any classes matching "${rawMsg}". Try asking:\n• "Find Physics classes"\n• "What classes are live right now?"\n• "Find teacher Perera"\n• "Progress summary for <student name>"`,
        links,
      });
    }

    const topClasses = matchingClasses.slice(0, 6);
    const lines = topClasses.map((c) => {
      const instName =
        (c.institutes as { name?: string } | null)?.name ?? "Institute";
      const teacherName =
        (c.profiles as { full_name?: string } | null)?.full_name ?? "Teacher";
      const hallName =
        (c.classrooms as { name_or_number?: string } | null)?.name_or_number ?? "Hall TBA";
      const isLive =
        c.day_of_week === currentDow &&
        currentTime >= c.start_time &&
        currentTime <= c.end_time;
      return `• **${c.title}** (${c.subject}) ${
        isLive ? "🟢 LIVE NOW" : ""
      }\n  Teacher: ${teacherName} • ${instName} (${hallName}) • ${getDayName(
        c.day_of_week
      )} ${formatTime12h(c.start_time)}–${formatTime12h(c.end_time)} • ${formatCurrency(
        Number(c.monthly_fee)
      )}`;
    });

    if (role === "institute_admin") {
      links.push({ label: "Open Live Locator", href: "/dashboard/institute/live" });
    } else if (role === "student") {
      links.push({ label: "Find & Enroll Classes", href: "/dashboard/student" });
    } else {
      links.push({ label: "Open My Timetable", href: "/dashboard/teacher/timetable" });
    }

    return NextResponse.json({
      reply: `Found **${matchingClasses.length}** class(es):\n${lines.join("\n")}`,
      links,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AIMS Chatter error" },
      { status: 500 }
    );
  }
}
