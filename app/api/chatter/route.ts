import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { isGoldenEmail } from "@/lib/golden";
import {
  formatCurrency,
  formatTime12h,
  getCurrentBillingMonth,
  getDayName,
  getSriLankaNow,
} from "@/lib/utils";

const reqSchema = z.object({
  message: z.string().min(1).max(500),
  localDay: z.number().int().min(0).max(6).optional(),
  localTime: z.string().regex(/^\d{2}:\d{2}:\d{2}$/).optional(),
});

interface ChatterLink {
  label: string;
  href: string;
}

function matchesAllTokens(haystack: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const lower = haystack.toLowerCase();
  return tokens.every((t) => lower.includes(t));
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

    const role = (isGoldenEmail(user.email)
      ? "golden_admin"
      : profile?.role ?? user.user_metadata?.role ?? "student") as
      | "golden_admin"
      | "institute_admin"
      | "teacher"
      | "student";

    const rawMsg = parsed.data.message.trim();
    const q = rawMsg.toLowerCase();
    const billingMonth = getCurrentBillingMonth();
    const lkNow = getSriLankaNow();
    const currentDow = parsed.data.localDay ?? lkNow.dayOfWeek;
    const currentTime = parsed.data.localTime ?? lkNow.time24;

    // Determine scope
    let instituteId: string | null = null;
    let allowedClassIds: string[] = [];

    if (role === "golden_admin") {
      const { data: cls } = await db.from("classes").select("id");
      allowedClassIds = (cls ?? []).map((c) => c.id);
    } else if (role === "institute_admin") {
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

    const stopWords = new Set([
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
      "institute",
      "institutes",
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
      "live",
      "now",
      "right",
      "active",
      "what",
      "check",
      "tell",
    ]);

    const searchTokens = q
      .replace(/[^\w\s@.-]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 1 && !stopWords.has(w));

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
          db.from("attendance").select("status").eq("student_id", user.id),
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
          examLines
            ? `\n**Recent Published Results:**\n${examLines}`
            : "\n• No published exam results yet."
        }`,
        links: [
          { label: "Open Results & Attendance", href: "/dashboard/student/results" },
          { label: "Open Fees & Receipts", href: "/dashboard/student/fees" },
        ],
      });
    }

    if (wantsProgress && (role === "institute_admin" || role === "teacher" || role === "golden_admin")) {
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
      const matched = allStudents.filter((s) =>
        matchesAllTokens(`${s.name} ${s.email} ${s.token}`, searchTokens)
      );

      if (matched.length === 0) {
        return NextResponse.json({
          reply: `No enrolled student found matching "${searchTokens.join(" ") || rawMsg}".`,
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

    // 2. SEARCH STUDENTS INTENT (Admin / Teacher / Golden)
    if (
      (q.includes("student") || q.includes("aims-")) &&
      (role === "institute_admin" || role === "teacher" || role === "golden_admin")
    ) {
      const { data: enrollments } =
        allowedClassIds.length > 0
          ? await db
              .from("enrollments")
              .select(
                "student_id, classes(title), students(qr_code_token, profiles(full_name, email))"
              )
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
          if (!existing.classes.includes(clsTitle)) existing.classes.push(clsTitle);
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
        matchesAllTokens(
          `${s.name} ${s.email} ${s.token} ${s.classes.join(" ")}`,
          searchTokens
        )
      );

      if (list.length === 0) {
        return NextResponse.json({
          reply: `No enrolled students found matching "${searchTokens.join(" ") || rawMsg}".`,
          links: [],
        });
      }

      const top = list.slice(0, 5);
      const lines = top.map(
        (s) =>
          `• **${s.name}** (${s.token}) — ${s.email} • Classes: ${s.classes.join(
            ", "
          )}`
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

    // 3. SEARCH INSTITUTES INTENT
    if (q.includes("institute") || q.includes("academy") || q.includes("center")) {
      const { data: institutes } = await db
        .from("institutes")
        .select("id, name, slug, address, contact_info")
        .order("name");

      const matched = (institutes ?? []).filter((i) =>
        matchesAllTokens(`${i.name} ${i.address ?? ""}`, searchTokens)
      );

      if (matched.length === 0) {
        return NextResponse.json({
          reply: `No institutes found matching "${searchTokens.join(" ") || rawMsg}".`,
          links: [{ label: "Browse Institute Directory", href: "/institutes" }],
        });
      }

      const lines = matched.slice(0, 5).map(
        (i) => `• **${i.name}**${i.address ? ` — ${i.address}` : ""}`
      );
      return NextResponse.json({
        reply: `Found **${matched.length}** institute(s):\n${lines.join("\n")}`,
        links: [{ label: "Browse Institutes", href: "/institutes" }],
      });
    }

    // 4. SEARCH TEACHERS INTENT
    if (
      q.includes("teacher") ||
      q.includes("sir") ||
      q.includes("madam") ||
      q.includes("teaches")
    ) {
      const { data: teachers } = await db
        .from("profiles")
        .select("id, full_name, email, subject")
        .eq("role", "teacher");

      const filtered = (teachers ?? []).filter((t) =>
        matchesAllTokens(
          `${t.full_name} ${t.subject ?? ""} ${t.email}`,
          searchTokens
        )
      );

      if (filtered.length === 0) {
        return NextResponse.json({
          reply: `No teachers found matching "${searchTokens.join(" ") || rawMsg}".`,
          links: [],
        });
      }

      const lines = filtered.slice(0, 5).map(
        (t) =>
          `• **${t.full_name}**${t.subject ? ` (${t.subject})` : ""} — ${t.email}`
      );
      return NextResponse.json({
        reply: `Found **${filtered.length}** teacher(s):\n${lines.join("\n")}`,
        links:
          role === "institute_admin"
            ? [
                {
                  label: "Open Teachers & Timetables",
                  href: "/dashboard/institute/teachers",
                },
              ]
            : [{ label: "Browse Courses", href: "/courses" }],
      });
    }

    // 5. FIND CLASSES / LIVE NOW / GENERAL SMART SEARCH
    const wantsLive = q.includes("live") || q.includes("now") || q.includes("active");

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

    const { data: classes } = await clsQuery
      .order("day_of_week")
      .order("start_time");

    const allClasses = classes ?? [];
    const liveOnly = allClasses.filter(
      (c) =>
        c.day_of_week === currentDow &&
        currentTime >= c.start_time &&
        currentTime <= c.end_time
    );

    const matchingClasses = (wantsLive ? liveOnly : allClasses).filter((c) => {
      const instName =
        (c.institutes as { name?: string } | null)?.name ?? "";
      const teacherName =
        (c.profiles as { full_name?: string } | null)?.full_name ?? "";
      const hallName =
        (c.classrooms as { name_or_number?: string } | null)?.name_or_number ?? "";

      const haystack = `${c.title} ${c.subject} ${teacherName} ${instName} ${hallName} ${getDayName(
        c.day_of_week
      )}`;
      return matchesAllTokens(haystack, searchTokens);
    });

    if (wantsLive && liveOnly.length === 0) {
      const upcoming = allClasses.slice(0, 4).map((c) => {
        const teacherName =
          (c.profiles as { full_name?: string } | null)?.full_name ?? "Teacher";
        return `• **${c.title}** — ${teacherName} (${getDayName(
          c.day_of_week
        )} ${formatTime12h(c.start_time)})`;
      });
      return NextResponse.json({
        reply: `No classes are live right now (${getDayName(
          currentDow
        )} ${formatTime12h(currentTime)}).${
          upcoming.length ? `\n\n**Scheduled Classes:**\n${upcoming.join("\n")}` : ""
        }`,
        links:
          role === "institute_admin"
            ? [{ label: "Open Live Locator", href: "/dashboard/institute/live" }]
            : [],
      });
    }

    if (matchingClasses.length > 0) {
      const topClasses = matchingClasses.slice(0, 6);
      const lines = topClasses.map((c) => {
        const instName =
          (c.institutes as { name?: string } | null)?.name ?? "Institute";
        const teacherName =
          (c.profiles as { full_name?: string } | null)?.full_name ?? "Teacher";
        const hallName =
          (c.classrooms as { name_or_number?: string } | null)?.name_or_number ??
          "Hall TBA";
        const isLive =
          c.day_of_week === currentDow &&
          currentTime >= c.start_time &&
          currentTime <= c.end_time;
        return `• **${c.title}** (${c.subject}) ${
          isLive ? "🟢 LIVE NOW" : ""
        }\n  Teacher: ${teacherName} • ${instName} (${hallName}) • ${getDayName(
          c.day_of_week
        )} ${formatTime12h(c.start_time)}–${formatTime12h(
          c.end_time
        )} • ${formatCurrency(Number(c.monthly_fee))}`;
      });

      if (role === "golden_admin") {
      const { data: cls } = await db.from("classes").select("id");
      allowedClassIds = (cls ?? []).map((c) => c.id);
    } else if (role === "institute_admin") {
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
    }

    return NextResponse.json({
      reply: `I couldn't find results for "${rawMsg}". Try asking:\n• "Find classes"\n• "What classes are live right now?"\n• "Find teacher <name>"\n• "Find student <name or AIMS ID>"\n• "Progress summary for <student>"`,
      links,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AIMS Chatter error" },
      { status: 500 }
    );
  }
}
