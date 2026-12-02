import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

const profileSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().optional().nullable(),
  subject: z.string().optional().nullable(),
  guardianContact: z.string().optional().nullable(),
  avatarUrl: z.string().optional().nullable(),
  newPassword: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid profile data" },
        { status: 400 }
      );
    }

    if (
      parsed.data.newPassword &&
      parsed.data.newPassword.length > 0 &&
      parsed.data.newPassword.length < 6
    ) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters" },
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

    const cleanEmail = parsed.data.email.trim().toLowerCase();
    const cleanName = parsed.data.fullName.trim();
    const cleanPhone = parsed.data.phone?.trim() || null;
    const cleanSubject = parsed.data.subject?.trim() || null;
    const cleanGuardian = parsed.data.guardianContact?.trim() || null;
    const cleanAvatar =
      parsed.data.avatarUrl !== undefined ? parsed.data.avatarUrl : undefined;

    // 1. Update auth.users (email, password, user_metadata)
    let usedAdmin = false;
    try {
      const admin = createAdminClient();
      usedAdmin = true;
      const authUpdates: {
        email?: string;
        email_confirm?: boolean;
        password?: string;
        user_metadata: Record<string, unknown>;
      } = {
        user_metadata: {
          ...user.user_metadata,
          full_name: cleanName,
          phone: cleanPhone,
          subject: cleanSubject,
          guardian_contact: cleanGuardian,
          ...(cleanAvatar !== undefined ? { avatar_url: cleanAvatar } : {}),
        },
      };

      if (cleanEmail !== (user.email ?? "").toLowerCase()) {
        authUpdates.email = cleanEmail;
        authUpdates.email_confirm = true;
      }
      if (parsed.data.newPassword && parsed.data.newPassword.length >= 6) {
        authUpdates.password = parsed.data.newPassword;
      }

      const { error: adminErr } = await admin.auth.admin.updateUserById(
        user.id,
        authUpdates
      );
      if (adminErr) {
        return NextResponse.json({ error: adminErr.message }, { status: 400 });
      }
    } catch {
      // Fallback to standard user auth update
      const authPayload: {
        email?: string;
        password?: string;
        data: Record<string, unknown>;
      } = {
        data: {
          full_name: cleanName,
          phone: cleanPhone,
          subject: cleanSubject,
          guardian_contact: cleanGuardian,
          ...(cleanAvatar !== undefined ? { avatar_url: cleanAvatar } : {}),
        },
      };
      if (cleanEmail !== (user.email ?? "").toLowerCase()) {
        authPayload.email = cleanEmail;
      }
      if (parsed.data.newPassword && parsed.data.newPassword.length >= 6) {
        authPayload.password = parsed.data.newPassword;
      }
      const { error: authErr } = await supabase.auth.updateUser(authPayload);
      if (authErr) {
        return NextResponse.json({ error: authErr.message }, { status: 400 });
      }
    }

    // 2. Sync public.profiles & public.students
    let db = supabase;
    if (usedAdmin) {
      db = createAdminClient();
    }

    const { error: profErr } = await db
      .from("profiles")
      .update({
        full_name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        subject: cleanSubject,
        ...(cleanAvatar !== undefined ? { avatar_url: cleanAvatar } : {}),
      })
      .eq("id", user.id);

    if (profErr) {
      // Retry without subject if column hasn't been migrated yet
      if (profErr.message.includes("subject")) {
        const { error: retryErr } = await db
          .from("profiles")
          .update({
            full_name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            ...(cleanAvatar !== undefined ? { avatar_url: cleanAvatar } : {}),
          })
          .eq("id", user.id);
        if (retryErr) {
          return NextResponse.json({ error: retryErr.message }, { status: 400 });
        }
      } else {
        return NextResponse.json({ error: profErr.message }, { status: 400 });
      }
    }

    if (parsed.data.guardianContact !== undefined) {
      await db
        .from("students")
        .update({ guardian_contact: cleanGuardian })
        .eq("id", user.id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update profile" },
      { status: 500 }
    );
  }
}
