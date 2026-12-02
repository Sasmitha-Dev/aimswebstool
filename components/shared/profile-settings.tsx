"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, KeyRound, Save, Trash2, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { UserRole } from "@/lib/types";

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported"));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export function ProfileSettings({
  role,
  initialFullName,
  initialEmail,
  initialPhone,
  initialSubject,
  initialGuardianContact,
  initialAvatarUrl,
}: {
  role: UserRole;
  initialFullName: string;
  initialEmail: string;
  initialPhone: string;
  initialSubject: string;
  initialGuardianContact: string;
  initialAvatarUrl: string | null;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState(initialFullName);
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState(initialPhone);
  const [subject, setSubject] = useState(initialSubject);
  const [guardianContact, setGuardianContact] = useState(initialGuardianContact);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(null);

    if (!file.type.startsWith("image/")) {
      setMsg({ type: "err", text: "Please select a valid image file (PNG, JPG, WebP)." });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setMsg({
        type: "err",
        text: "Profile photo must be under 2 MB. Please choose a smaller image.",
      });
      return;
    }

    try {
      const dataUrl = await compressImageToDataUrl(file);
      setAvatarUrl(dataUrl);
      setMsg({
        type: "ok",
        text: 'Photo ready! Click "Save Profile Changes" below to apply it.',
      });
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Could not process image.",
      });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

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
        avatarUrl,
        newPassword: newPassword || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error ?? "Failed to update profile." });
    } else {
      setMsg({
        type: "ok",
        text: "Your profile, photo, and security settings have been saved.",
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
            Update your photo, name, email, phone number, and password.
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
        {/* Profile Photo Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-[#4F46E5]" />
              <CardTitle>Profile Picture</CardTitle>
            </div>
            <CardDescription>
              Upload a square or portrait photo (PNG, JPG, WebP — max 2 MB)
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E2E8F0] bg-indigo-50 text-lg font-bold text-[#4F46E5]">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                fullName.slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleAvatarChange}
                className="hidden"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => fileRef.current?.click()}
              >
                <Camera className="h-3.5 w-3.5" /> Upload Photo (&lt; 2 MB)
              </Button>
              {avatarUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-rose-600 hover:bg-rose-50"
                  onClick={() => setAvatarUrl(null)}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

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
