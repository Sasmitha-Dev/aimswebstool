"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Save, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { UserRole } from "@/lib/types";

export function ProfileSettings({
  role,
  initialFullName,
  initialEmail,
  initialPhone,
  initialSubject,
  initialGuardianContact,
}: {
  role: UserRole;
  initialFullName: string;
  initialEmail: string;
  initialPhone: string;
  initialSubject: string;
  initialGuardianContact: string;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialFullName);
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState(initialPhone);
  const [subject, setSubject] = useState(initialSubject);
  const [guardianContact, setGuardianContact] = useState(initialGuardianContact);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);

    if (newPassword && newPassword !== confirmPassword) {
      setMsg({ type: "err", text: "New passwords do not match." });
      return;
    }

    setSaving(true);
    const res = await fetch("/api/profile/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        email,
        phone,
        subject: role === "teacher" ? subject : undefined,
        guardianContact: role === "student" ? guardianContact : undefined,
        newPassword: newPassword || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error ?? "Failed to update profile." });
    } else {
      setMsg({
        type: "ok",
        text: "Your profile and security settings have been saved to the database.",
      });
      setNewPassword("");
      setConfirmPassword("");
      router.refresh();
    }
    setSaving(false);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Profile & Account Settings
          </h1>
          <p className="text-xs text-[#475569]">
            Update your name, email, phone number, and account password.
          </p>
        </div>
        <Badge variant="indigo">{role.replace("_", " ")}</Badge>
      </div>

      {msg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            msg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {msg.text}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <UserCog className="h-4 w-4 text-[#4F46E5]" />
              <CardTitle>Personal Details</CardTitle>
            </div>
            <CardDescription>
              Changes automatically sync with your AIMS profile and login
              credentials
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                Full Name
              </label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Email Address
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Phone Number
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
                  Primary Subject Taught
                </label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Accounting, Physics, Mathematics"
                />
              </div>
            )}

            {role === "student" && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Guardian Contact
                </label>
                <Input
                  value={guardianContact}
                  onChange={(e) => setGuardianContact(e.target.value)}
                  placeholder="+94 77 987 6543"
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#4F46E5]" />
              <CardTitle>Change Password</CardTitle>
            </div>
            <CardDescription>
              Leave blank if you do not want to change your current password
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                New Password
              </label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                Confirm New Password
              </label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
              />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" className="w-full sm:w-auto" disabled={saving}>
          <Save className="h-4 w-4" />
          {saving ? "Saving Changes..." : "Save Profile Changes"}
        </Button>
      </form>
    </div>
  );
}
