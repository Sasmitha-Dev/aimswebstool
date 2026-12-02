"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import type { UserRole } from "@/lib/types";

const registerSchema = z
  .object({
    fullName: z.string().min(2, "Full name is required"),
    email: z.string().email("Enter a valid email address"),
    phone: z.string().optional(),
    role: z.enum(["institute_admin", "teacher", "student"]),
    subject: z.string().optional(),
    guardianContact: z.string().optional(),
    password: z.string().min(6, "Password must be at least 6 characters"),
  })
  .refine(
    (data) => data.role !== "teacher" || (data.subject && data.subject.trim().length >= 2),
    {
      message: "Please enter the subject you are going to teach",
      path: ["subject"],
    }
  );

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole = searchParams.get("role");
  const validInitialRole: UserRole =
    initialRole === "institute_admin" ||
    initialRole === "teacher" ||
    initialRole === "student"
      ? initialRole
      : "student";

  const [mounted, setMounted] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>(validInitialRole);
  const [subject, setSubject] = useState("");
  const [guardianContact, setGuardianContact] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-xs text-center text-sm text-[#475569]">
        Loading registration form...
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsed = registerSchema.safeParse({
      fullName,
      email,
      phone: phone || undefined,
      role,
      subject: subject || undefined,
      guardianContact: guardianContact || undefined,
      password,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your details");
      return;
    }

    setLoading(true);
    const supabase = createClient();

    // Try server-side admin registration first (bypasses Supabase email rate limits when service role key is set)
    const apiRes = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    const apiData = await apiRes.json();

    if (!apiRes.ok) {
      setError(apiData.error ?? "Registration failed");
      setLoading(false);
      return;
    }

    if (apiData.ok) {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (signInErr) {
        setError(signInErr.message);
        setLoading(false);
        return;
      }
      if (role === "institute_admin") router.push("/dashboard/institute");
      else if (role === "teacher") router.push("/dashboard/teacher");
      else router.push("/dashboard/student");
      router.refresh();
      return;
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: {
          full_name: parsed.data.fullName,
          role: parsed.data.role,
          phone: parsed.data.phone ?? null,
          subject: parsed.data.subject ?? null,
          guardian_contact: parsed.data.guardianContact ?? null,
        },
      },
    });

    if (signUpError) {
      if (signUpError.message.toLowerCase().includes("rate limit")) {
        setError(
          "Supabase email rate limit exceeded. Either disable 'Confirm email' in Supabase Dashboard → Authentication → Providers → Email, or add your SUPABASE_SERVICE_ROLE_KEY to .env.local and restart the dev server."
        );
      } else {
        setError(signUpError.message);
      }
      setLoading(false);
      return;
    }

    if (!data.session) {
      setNotice(
        "Account created. Please verify your email address if confirmation is enabled, then sign in."
      );
      setLoading(false);
      return;
    }

    if (role === "institute_admin") router.push("/dashboard/institute");
    else if (role === "teacher") router.push("/dashboard/teacher");
    else router.push("/dashboard/student");
    router.refresh();
  }

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-xs">
      <h1 className="text-xl font-bold text-[#0F172A]">Create AIMS account</h1>
      <p className="mt-1 text-xs text-[#475569]">
        Choose your role to provision your portal and permissions automatically.
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
            Account role
          </label>
          <Select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
          >
            <option value="student">Student (Get QR Pass & Enroll)</option>
            <option value="teacher">Teacher / Lecturer</option>
            <option value="institute_admin">Academic Institute Admin</option>
          </Select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
            Full name
          </label>
          <Input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Amara Perera"
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
              Email address
            </label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
              Phone number
            </label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+94 77 123 4567"
            />
          </div>
        </div>

        {role === "teacher" && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
              Subject you teach
            </label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Accounting, Physics, Combined Mathematics"
              required
            />
          </div>
        )}

        {role === "student" && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
              Guardian contact (optional)
            </label>
            <Input
              value={guardianContact}
              onChange={(e) => setGuardianContact(e.target.value)}
              placeholder="+94 77 987 6543"
            />
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
            Password
          </label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            required
          />
        </div>

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Provisioning account..." : "Create account"}
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-[#475569]">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-[#4F46E5] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/aimslogo.jpeg"
            alt="AIMS Logo"
            className="h-9 w-9 shrink-0 rounded-lg object-cover border border-[#E2E8F0]"
          />
          <span className="text-lg font-bold tracking-tight text-[#0F172A]">
            AIMS
          </span>
        </Link>
        <Suspense fallback={<div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#475569]">Loading form...</div>}>
          <RegisterForm />
        </Suspense>
      </div>
    </div>
  );
}
