import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { NoticesManager } from "@/components/teacher/notices-manager";

export default async function TeacherNoticesPage() {
  const { userId } = await requireRole("teacher");
  const supabase = await createClient();

  const [{ data: affiliations }, { data: classes }, { data: notices }] =
    await Promise.all([
      supabase
        .from("institute_teachers")
        .select("institute_id, institutes(id, name)")
        .eq("teacher_id", userId)
        .eq("status", "active"),
      supabase
        .from("classes")
        .select("id, institute_id, title, institutes(name)")
        .eq("teacher_id", userId)
        .eq("is_active", true),
      supabase
        .from("notices")
        .select("id, title, content, target_audience, created_at, institutes(name), classes(title)")
        .eq("sender_id", userId)
        .order("created_at", { ascending: false }),
    ]);

  const institutes = (affiliations ?? [])
    .map((a) => a.institutes as { id?: string; name?: string } | null)
    .filter((i): i is { id: string; name: string } => Boolean(i?.id && i?.name));

  const mappedClasses = (classes ?? []).map((c) => ({
    id: c.id,
    institute_id: c.institute_id,
    title: c.title,
    institute_name:
      (c.institutes as { name?: string } | null)?.name ?? "Institute",
  }));

  const mappedNotices = (notices ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    content: n.content,
    target_audience: n.target_audience,
    institute_name:
      (n.institutes as { name?: string } | null)?.name ?? "Institute",
    class_title: (n.classes as { title?: string } | null)?.title ?? null,
    created_at: n.created_at,
  }));

  return (
    <NoticesManager
      teacherId={userId}
      institutes={institutes}
      classes={mappedClasses}
      notices={mappedNotices}
    />
  );
}
