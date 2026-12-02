"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  Crown,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatTime12h, getDayName } from "@/lib/utils";

export interface GoldenInstitute {
  id: string;
  name: string;
  slug: string;
  address: string | null;
  contact_info: string | null;
  admin_name: string;
}

export interface GoldenTeacher {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  joined_at: string;
  affiliations: { id: string; institute_id: string; institute_name: string; status: string }[];
  classes: {
    id: string;
    title: string;
    subject: string;
    institute_name: string;
    hall_name: string;
    day_of_week: number;
    start_time: string;
    monthly_fee: number;
    enrolled_count: number;
  }[];
}

export interface GoldenStudent {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  guardian_contact: string | null;
  qr_code_token: string;
  joined_at: string;
  attendance_summary: string;
  total_paid: number;
  exam_results: {
    title: string;
    marks: number;
    max_marks: number;
    grade: string;
    is_published: boolean;
  }[];
  enrollments: {
    id: string;
    class_id: string;
    class_title: string;
    teacher_name: string;
    institute_name: string;
    admission_status: string;
    fee_status: "paid" | "unpaid" | "free_card";
  }[];
}

export interface GoldenClassOption {
  id: string;
  title: string;
  institute_name: string;
}

export function GoldenPortal({
  institutes,
  teachers,
  students,
  classes,
  adminUsers,
}: {
  institutes: GoldenInstitute[];
  teachers: GoldenTeacher[];
  students: GoldenStudent[];
  classes: GoldenClassOption[];
  adminUsers: { id: string; full_name: string; email: string }[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"institutes" | "teachers" | "students">("institutes");
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Create Institute Form
  const [newInstName, setNewInstName] = useState("");
  const [newInstAddr, setNewInstAddr] = useState("");
  const [newInstContact, setNewInstContact] = useState("");
  const [newInstAdminId, setNewInstAdminId] = useState(adminUsers[0]?.id ?? "");

  // Edit states
  const [editInstId, setEditInstId] = useState<string | null>(null);
  const [editInstForm, setEditInstForm] = useState({
    name: "",
    address: "",
    contactInfo: "",
  });

  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    subject: "",
    guardianContact: "",
  });

  const [assignInstByTeacher, setAssignInstByTeacher] = useState<Record<string, string>>({});
  const [enrollClassByStudent, setEnrollClassByStudent] = useState<Record<string, string>>({});

  async function callGolden(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/golden", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error ?? "Action failed" });
    } else {
      setMsg({ type: "ok", text: successMsg });
      router.refresh();
    }
    setBusy(false);
    return res.ok;
  }

  const q = search.trim().toLowerCase();
  const filteredInstitutes = useMemo(
    () =>
      !q
        ? institutes
        : institutes.filter(
            (i) =>
              i.name.toLowerCase().includes(q) ||
              (i.address?.toLowerCase().includes(q) ?? false) ||
              i.admin_name.toLowerCase().includes(q)
          ),
    [institutes, q]
  );

  const filteredTeachers = useMemo(
    () =>
      !q
        ? teachers
        : teachers.filter(
            (t) =>
              t.full_name.toLowerCase().includes(q) ||
              t.email.toLowerCase().includes(q) ||
              (t.subject?.toLowerCase().includes(q) ?? false)
          ),
    [teachers, q]
  );

  const filteredStudents = useMemo(
    () =>
      !q
        ? students
        : students.filter(
            (s) =>
              s.full_name.toLowerCase().includes(q) ||
              s.email.toLowerCase().includes(q) ||
              s.qr_code_token.toLowerCase().includes(q)
          ),
    [students, q]
  );

  return (
    <div className="space-y-6">
      {/* Luxury Gold & Obsidian Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-[#16120a] via-[#1d1609] to-[#0d0b07] p-6 sm:p-8 text-amber-50 shadow-xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-300">
              <Crown className="h-3.5 w-3.5 text-amber-400" />
              Creator & Developer Command Center
            </div>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
              Golden Portal
            </h1>
            <p className="mt-1 text-xs text-amber-200/80">
              Full platform control over every Institute, Teacher, Student, and
              Enrollment. Passwords remain encrypted and hidden.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-black/30 px-4 py-2.5 text-xs text-amber-200">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            <span>Super-Admin Mode Active</span>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          {[
            { label: "Institutes", value: institutes.length, icon: Building2 },
            { label: "Teachers", value: teachers.length, icon: GraduationCap },
            { label: "Students", value: students.length, icon: Users },
            { label: "Active Classes", value: classes.length, icon: Crown },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-xl border border-amber-400/25 bg-black/35 p-4"
              >
                <div className="flex items-center justify-between text-xs text-amber-200/75">
                  <span>{stat.label}</span>
                  <Icon className="h-4 w-4 text-amber-400" />
                </div>
                <p className="mt-1.5 font-mono-num text-2xl font-bold text-amber-300">
                  {stat.value}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            msg.type === "ok"
              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
              : "border-rose-300 bg-rose-50 text-rose-800"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Search & Golden Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-amber-400/35 bg-white p-1 text-xs">
          {(["institutes", "teachers", "students"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-1.5 font-semibold capitalize transition-colors cursor-pointer ${
                tab === t
                  ? "bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 shadow-xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              {t} (
              {t === "institutes"
                ? filteredInstitutes.length
                : t === "teachers"
                ? filteredTeachers.length
                : filteredStudents.length}
              )
            </button>
          ))}
        </div>

        <div className="relative sm:w-80">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-amber-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Global search (name, email, AIMS ID)..."
            className="pl-8 border-amber-400/40"
          />
        </div>
      </div>

      {/* TAB 1: INSTITUTES */}
      {tab === "institutes" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-amber-400/35 bg-white p-5 lg:col-span-4 h-fit">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Add New Institute
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              Provision a new academy under any admin
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await callGolden(
                  {
                    action: "create_institute",
                    name: newInstName,
                    address: newInstAddr,
                    contactInfo: newInstContact,
                    adminId: newInstAdminId,
                  },
                  `Created institute "${newInstName}".`
                );
                if (ok) {
                  setNewInstName("");
                  setNewInstAddr("");
                  setNewInstContact("");
                }
              }}
              className="mt-4 space-y-3"
            >
              <Input
                value={newInstName}
                onChange={(e) => setNewInstName(e.target.value)}
                placeholder="Institute Name"
                required
              />
              <Input
                value={newInstAddr}
                onChange={(e) => setNewInstAddr(e.target.value)}
                placeholder="Address / City"
              />
              <Input
                value={newInstContact}
                onChange={(e) => setNewInstContact(e.target.value)}
                placeholder="Contact Phone / Email"
              />
              <Select
                value={newInstAdminId}
                onChange={(e) => setNewInstAdminId(e.target.value)}
              >
                {adminUsers.map((a) => (
                  <option key={a.id} value={a.id}>
                    Admin: {a.full_name} ({a.email})
                  </option>
                ))}
              </Select>
              <Button
                type="submit"
                disabled={busy}
                className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 hover:from-amber-400 hover:to-yellow-400"
              >
                <Plus className="h-4 w-4" /> Create Institute
              </Button>
            </form>
          </div>

          <div className="space-y-3 lg:col-span-8">
            {filteredInstitutes.map((inst) => (
              <div
                key={inst.id}
                className="rounded-xl border border-amber-400/35 bg-white p-5"
              >
                {editInstId === inst.id ? (
                  <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <Input
                        value={editInstForm.name}
                        onChange={(e) =>
                          setEditInstForm((p) => ({ ...p, name: e.target.value }))
                        }
                        placeholder="Name"
                      />
                      <Input
                        value={editInstForm.address}
                        onChange={(e) =>
                          setEditInstForm((p) => ({ ...p, address: e.target.value }))
                        }
                        placeholder="Address"
                      />
                      <Input
                        value={editInstForm.contactInfo}
                        onChange={(e) =>
                          setEditInstForm((p) => ({
                            ...p,
                            contactInfo: e.target.value,
                          }))
                        }
                        placeholder="Contact"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={async () => {
                          const ok = await callGolden(
                            {
                              action: "update_institute",
                              id: inst.id,
                              ...editInstForm,
                            },
                            `Updated "${editInstForm.name}".`
                          );
                          if (ok) setEditInstId(null);
                        }}
                      >
                        <Check className="h-3.5 w-3.5" /> Save
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditInstId(null)}
                      >
                        <X className="h-3.5 w-3.5" /> Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-base font-bold text-[#0F172A]">
                          {inst.name}
                        </p>
                        <Badge variant="amber">/{inst.slug}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-[#475569]">
                        Admin: {inst.admin_name}
                        {inst.address ? ` • ${inst.address}` : ""}
                        {inst.contact_info ? ` • ${inst.contact_info}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditInstId(inst.id);
                          setEditInstForm({
                            name: inst.name,
                            address: inst.address ?? "",
                            contactInfo: inst.contact_info ?? "",
                          });
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy}
                        onClick={() =>
                          callGolden(
                            { action: "delete_institute", id: inst.id },
                            `Deleted institute "${inst.name}".`
                          )
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: TEACHERS */}
      {tab === "teachers" && (
        <div className="space-y-4">
          {filteredTeachers.map((t) => (
            <div
              key={t.id}
              className="rounded-xl border border-amber-400/35 bg-white p-5 space-y-4"
            >
              {editUserId === t.id ? (
                <div className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-4">
                    <Input
                      value={editUserForm.fullName}
                      onChange={(e) =>
                        setEditUserForm((p) => ({ ...p, fullName: e.target.value }))
                      }
                      placeholder="Full Name"
                    />
                    <Input
                      value={editUserForm.email}
                      onChange={(e) =>
                        setEditUserForm((p) => ({ ...p, email: e.target.value }))
                      }
                      placeholder="Email"
                    />
                    <Input
                      value={editUserForm.phone}
                      onChange={(e) =>
                        setEditUserForm((p) => ({ ...p, phone: e.target.value }))
                      }
                      placeholder="Phone"
                    />
                    <Input
                      value={editUserForm.subject}
                      onChange={(e) =>
                        setEditUserForm((p) => ({ ...p, subject: e.target.value }))
                      }
                      placeholder="Subject"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={async () => {
                        const ok = await callGolden(
                          { action: "update_user", userId: t.id, ...editUserForm },
                          `Updated teacher ${editUserForm.fullName}.`
                        );
                        if (ok) setEditUserId(null);
                      }}
                    >
                      <Check className="h-3.5 w-3.5" /> Save
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditUserId(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-base font-bold text-[#0F172A]">
                        {t.full_name}
                      </p>
                      {t.subject && <Badge variant="indigo">{t.subject}</Badge>}
                      <Badge variant="neutral">{t.classes.length} class(es)</Badge>
                    </div>
                    <p className="text-xs text-[#475569]">
                      {t.email} {t.phone ? `• ${t.phone}` : ""} • Joined{" "}
                      {new Date(t.joined_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditUserId(t.id);
                        setEditUserForm({
                          fullName: t.full_name,
                          email: t.email,
                          phone: t.phone ?? "",
                          subject: t.subject ?? "",
                          guardianContact: "",
                        });
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() =>
                        callGolden(
                          { action: "delete_user", userId: t.id },
                          `Removed teacher ${t.full_name}.`
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Teacher's Classes */}
              {t.classes.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2 border-t border-[#E2E8F0] pt-3">
                  {t.classes.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <p className="font-semibold text-[#0F172A]">
                        {c.title} ({c.subject})
                      </p>
                      <p className="text-[#475569]">
                        {c.institute_name} • {c.hall_name} •{" "}
                        {getDayName(c.day_of_week).slice(0, 3)}{" "}
                        {formatTime12h(c.start_time)} • {c.enrolled_count}{" "}
                        students • {formatCurrency(c.monthly_fee)}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Assign or Remove Teacher from Institutes */}
              <div className="border-t border-[#E2E8F0] pt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {t.affiliations.length === 0 ? (
                    <span className="text-xs text-[#475569]">
                      Not assigned to any institute
                    </span>
                  ) : (
                    t.affiliations.map((aff) => (
                      <span
                        key={aff.id}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs"
                      >
                        <span>{aff.institute_name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            callGolden(
                              {
                                action: "remove_teacher_affiliation",
                                affiliationId: aff.id,
                              },
                              `Removed ${t.full_name} from ${aff.institute_name}.`
                            )
                          }
                          className="text-rose-600 hover:text-rose-800 cursor-pointer"
                          title="Remove from institute"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                <div className="flex gap-2">
                  <Select
                    value={assignInstByTeacher[t.id] ?? institutes[0]?.id ?? ""}
                    onChange={(e) =>
                      setAssignInstByTeacher((p) => ({
                        ...p,
                        [t.id]: e.target.value,
                      }))
                    }
                    className="h-8 w-48 text-xs"
                  >
                    {institutes.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || institutes.length === 0}
                    onClick={() =>
                      callGolden(
                        {
                          action: "assign_teacher",
                          teacherId: t.id,
                          instituteId:
                            assignInstByTeacher[t.id] ?? institutes[0]?.id,
                        },
                        `Assigned ${t.full_name} to institute.`
                      )
                    }
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: STUDENTS */}
      {tab === "students" && (
        <div className="space-y-4">
          {filteredStudents.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-amber-400/35 bg-white p-5 space-y-4"
            >
              {editUserId === s.id ? (
                <div className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-4">
                    <Input
                      value={editUserForm.fullName}
                      onChange={(e) =>
                        setEditUserForm((p) => ({ ...p, fullName: e.target.value }))
                      }
                      placeholder="Full Name"
                    />
                    <Input
                      value={editUserForm.email}
                      onChange={(e) =>
                        setEditUserForm((p) => ({ ...p, email: e.target.value }))
                      }
                      placeholder="Email"
                    />
                    <Input
                      value={editUserForm.phone}
                      onChange={(e) =>
                        setEditUserForm((p) => ({ ...p, phone: e.target.value }))
                      }
                      placeholder="Phone"
                    />
                    <Input
                      value={editUserForm.guardianContact}
                      onChange={(e) =>
                        setEditUserForm((p) => ({
                          ...p,
                          guardianContact: e.target.value,
                        }))
                      }
                      placeholder="Guardian Contact"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={async () => {
                        const ok = await callGolden(
                          { action: "update_user", userId: s.id, ...editUserForm },
                          `Updated student ${editUserForm.fullName}.`
                        );
                        if (ok) setEditUserId(null);
                      }}
                    >
                      <Check className="h-3.5 w-3.5" /> Save
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditUserId(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-bold text-[#0F172A]">
                        {s.full_name}
                      </p>
                      <Badge variant="sky" className="font-mono-num">
                        {s.qr_code_token}
                      </Badge>
                      <Badge variant="emerald">
                        Att: {s.attendance_summary}
                      </Badge>
                      <Badge variant="amber" className="font-mono-num">
                        Paid: {formatCurrency(s.total_paid)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[#475569]">
                      {s.email} {s.phone ? `• ${s.phone}` : ""}
                      {s.guardian_contact
                        ? ` • Guardian: ${s.guardian_contact}`
                        : ""}{" "}
                      • Joined {new Date(s.joined_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditUserId(s.id);
                        setEditUserForm({
                          fullName: s.full_name,
                          email: s.email,
                          phone: s.phone ?? "",
                          subject: "",
                          guardianContact: s.guardian_contact ?? "",
                        });
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() =>
                        callGolden(
                          { action: "delete_user", userId: s.id },
                          `Removed student ${s.full_name}.`
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Enroll or Remove Student from Any Class / Institute */}
              <div className="border-t border-[#E2E8F0] pt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {s.enrollments.length === 0 ? (
                    <span className="text-xs text-[#475569]">
                      Not enrolled in any class
                    </span>
                  ) : (
                    s.enrollments.map((en) => (
                      <span
                        key={en.id}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs"
                      >
                        <span>
                          <strong>{en.class_title}</strong> ({en.teacher_name} •{" "}
                          {en.institute_name}) — {en.admission_status} •{" "}
                          <span
                            className={
                              en.fee_status === "paid"
                                ? "text-emerald-700 font-semibold"
                                : en.fee_status === "free_card"
                                ? "text-sky-700 font-semibold"
                                : "text-rose-700 font-semibold"
                            }
                          >
                            {en.fee_status}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            callGolden(
                              {
                                action: "remove_student_enrollment",
                                enrollmentId: en.id,
                              },
                              `Removed ${s.full_name} from ${en.class_title}.`
                            )
                          }
                          className="text-rose-600 hover:text-rose-800 cursor-pointer"
                          title="Remove from class"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                <div className="flex gap-2">
                  <Select
                    value={enrollClassByStudent[s.id] ?? classes[0]?.id ?? ""}
                    onChange={(e) =>
                      setEnrollClassByStudent((p) => ({
                        ...p,
                        [s.id]: e.target.value,
                      }))
                    }
                    className="h-8 w-56 text-xs"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({c.institute_name})
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || classes.length === 0}
                    onClick={() =>
                      callGolden(
                        {
                          action: "enroll_student",
                          studentId: s.id,
                          classId: enrollClassByStudent[s.id] ?? classes[0]?.id,
                        },
                        `Enrolled ${s.full_name} in class.`
                      )
                    }
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Enroll
                  </Button>
                </div>
              </div>

              {s.exam_results.length > 0 && (
                <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-2.5 text-[11px]">
                  <span className="font-semibold text-[#475569]">Exams:</span>
                  {s.exam_results.map((ex, idx) => (
                    <Badge
                      key={idx}
                      variant={ex.is_published ? "indigo" : "neutral"}
                    >
                      {ex.title}: {ex.marks}/{ex.max_marks} ({ex.grade})
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
