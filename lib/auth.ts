import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import type { Profile, UserRole } from "@/lib/types";

export async function requireRole(
  expectedRole: UserRole | UserRole[]
): Promise<{
  userId: string;
  profile: Profile;
}> {
  const allowed = Array.isArray(expectedRole) ? expectedRole : [expectedRole];
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) {
    const fallbackRole =
      (user.user_metadata?.role as UserRole) ?? allowed[0];
    const fallbackProfile: Profile = {
      id: user.id,
      role: fallbackRole,
      full_name:
        (user.user_metadata?.full_name as string) ??
        user.email?.split("@")[0] ??
        "User",
      email: user.email ?? "",
      phone: (user.user_metadata?.phone as string) ?? null,
      avatar_url: null,
      created_at: new Date().toISOString(),
    };
    if (!allowed.includes(fallbackProfile.role)) {
      redirect("/dashboard");
    }
    return { userId: user.id, profile: fallbackProfile };
  }

  if (!allowed.includes(profile.role as UserRole)) {
    redirect("/dashboard");
  }

  return { userId: user.id, profile: profile as Profile };
}
