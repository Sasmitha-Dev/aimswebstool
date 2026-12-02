import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { isGoldenEmail } from "@/lib/golden";

export default async function DashboardIndexPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  if (isGoldenEmail(user.email)) {
    redirect("/dashboard/golden");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const role = profile?.role ?? user.user_metadata?.role;

  if (role === "golden_admin") redirect("/dashboard/golden");
  if (role === "institute_admin") redirect("/dashboard/institute");
  if (role === "teacher") redirect("/dashboard/teacher");
  redirect("/dashboard/student");
}
