import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ items: [] }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const role = profile?.role ?? (user.user_metadata?.role as string);

    const items: Array<{
      id: string;
      kind: "notice" | "reminder";
      title: string;
      content: string;
      meta: string;
      createdAt: string;
      canDelete: boolean;
    }> = [];

    if (role === "institute_admin") {
      const { data: inst } = await supabase
        .from("institutes")
        .select("id")
        .eq("admin_id", user.id)
        .single();

      if (inst) {
        const { data: notices } = await supabase
          .from("notices")
          .select("id, sender_id, title, content, target_audience, created_at, profiles(full_name)")
          .eq("institute_id", inst.id)
          .order("created_at", { ascending: false })
          .limit(12);

        for (const n of notices ?? []) {
          const sender =
            (n.profiles as { full_name?: string } | null)?.full_name ?? "Staff";
          items.push({
            id: n.id,
            kind: "notice",
            title: n.title,
            content: n.content,
            meta: `From ${sender} • ${n.target_audience}`,
            createdAt: n.created_at,
            canDelete: true,
          });
        }
      }
    } else if (role === "teacher") {
      let db = supabase;
      try {
        db = createAdminClient();
      } catch {
        // Fallback to authenticated user client
      }

      const [{ data: myClasses }, { data: myInsts }] = await Promise.all([
        db.from("classes").select("id").eq("teacher_id", user.id),
        db
          .from("institute_teachers")
          .select("institute_id")
          .eq("teacher_id", user.id)
          .eq("status", "active"),
      ]);
      const myClassIds = (myClasses ?? []).map((c) => c.id);
      const myInstIds = (myInsts ?? []).map((i) => i.institute_id);

      const { data: notices } = await db
        .from("notices")
        .select("id, sender_id, institute_id, class_id, title, content, target_audience, created_at, institutes(name)")
        .order("created_at", { ascending: false })
        .limit(30);

      for (const n of notices ?? []) {
        const isMine = n.sender_id === user.id;
        const isMyClassUpdate = Boolean(n.class_id && myClassIds.includes(n.class_id));
        const isAffiliatedAll =
          n.target_audience === "all" && myInstIds.includes(n.institute_id);
        if (!isMine && !isMyClassUpdate && !isAffiliatedAll) continue;

        const inst =
          (n.institutes as { name?: string } | null)?.name ?? "Institute";
        items.push({
          id: n.id,
          kind: "notice",
          title: n.title,
          content: n.content,
          meta: `${inst} • ${
            n.target_audience === "institute" ? "To Admin" : "Class Update / Notice"
          }`,
          createdAt: n.created_at,
          canDelete: isMine,
        });
      }
    } else {
      const [{ data: notices }, { data: reminders }] = await Promise.all([
        supabase
          .from("notices")
          .select("id, title, content, created_at, institutes(name)")
          .order("created_at", { ascending: false })
          .limit(8),
        supabase
          .from("class_reminders")
          .select("id, message, created_at")
          .eq("student_id", user.id)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      for (const r of reminders ?? []) {
        items.push({
          id: r.id,
          kind: "reminder",
          title: "1-Hour Class Reminder",
          content: r.message,
          meta: "Scheduled Reminder",
          createdAt: r.created_at,
          canDelete: false,
        });
      }

      for (const n of notices ?? []) {
        const inst =
          (n.institutes as { name?: string } | null)?.name ?? "Institute";
        items.push({
          id: n.id,
          kind: "notice",
          title: n.title,
          content: n.content,
          meta: inst,
          createdAt: n.created_at,
          canDelete: false,
        });
      }
    }

    items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing notice id" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { error } = await supabase.from("notices").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed" },
      { status: 500 }
    );
  }
}
