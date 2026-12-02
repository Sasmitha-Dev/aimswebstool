"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Check,
  Crown,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { TeacherAvatar } from "@/components/shared/teacher-avatar";
import { formatCurrency, formatTime12h, getDayName } from "@/lib/utils";

export interface GoldenInstitute {
  id: string;
  name: string;
  slug: string;
  address: string | null;
  contact_info: string | null;
  admin_name: string;
}

export interface GoldenClassroomItem {
  id: string;
  institute_id: string;
  name_or_number: string;
  max_capacity: number;
  facilities: string[];
}

export interface GoldenClassItem {
  id: string;
  institute_id: string;
  teacher_id: string;
  classroom_id: string | null;
  title: string;
  subject: string;
  institute_name: string;
  teacher_name: string;
  teacher_avatar_url: string | null;
  hall_name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  monthly_fee: number;
  enrolled_count: number;
}

export interface GoldenTeacher {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  joined_at: string;
  affiliations: {
    id: string;
    institute_id: string;
    institute_name: string;
    status: string;
  }[];
  classes: GoldenClassItem[];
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
    institute_id: string;
    class_title: string;
    teacher_name: string;
    institute_name: string;
    admission_status: string;
    is_free_card: boolean;
    fee_status: "paid" | "unpaid" | "free_card";
  }[];
}

export function GoldenPortal({
  institutes,
  classrooms,
  classes,
  teachers,
  students,
  adminUsers,
}: {
  institutes: GoldenInstitute[];
  classrooms: GoldenClassroomItem[];
  classes: GoldenClassItem[];
  teachers: GoldenTeacher[];
  students: GoldenStudent[];
  adminUsers: { id: string; full_name: string; email: string }[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"institutes" | "teachers" | "students">(
    "institutes"
  );
  const [selectedInstituteId, setSelectedInstituteId] = useState<string | null>(
    null
  );
  const [instSubTab, setInstSubTab] = useState<
    "classrooms" | "classes" | "teachers" | "students"
  >("classrooms");

  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  // Create Institute
  const [newInstName, setNewInstName] = useState("");
  const [newInstAddr, setNewInstAddr] = useState("");
  const [newInstContact, setNewInstContact] = useState("");
  const [newInstAdminId, setNewInstAdminId] = useState(adminUsers[0]?.id ?? "");

  // Edit Institute
  const [editInstId, setEditInstId] = useState<string | null>(null);
  const [editInstForm, setEditInstForm] = useState({
    name: "",
    address: "",
    contactInfo: "",
  });

  // Edit Teacher / Student
  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    subject: "",
    guardianContact: "",
  });

  // Classroom Add/Edit inside selected institute
  const [newHallName, setNewHallName] = useState("");
  const [newHallCap, setNewHallCap] = useState("50");
  const [newHallFac, setNewHallFac] = useState("Projector, Whiteboard, AC");
  const [editHallId, setEditHallId] = useState<string | null>(null);
  const [editHallForm, setEditHallForm] = useState({
    nameOrNumber: "",
    maxCapacity: "50",
    facilities: "",
  });

  // Class Add/Edit inside selected institute
  const [newCls, setNewCls] = useState({
    title: "",
    subject: "",
    teacherId: "",
    classroomId: "",
    dayOfWeek: "6",
    startTime: "08:30",
    endTime: "10:30",
    monthlyFee: "2500",
  });
  const [editClsId, setEditClsId] = useState<string | null>(null);
  const [editClsForm, setEditClsForm] = useState({
    title: "",
    subject: "",
    teacherId: "",
    classroomId: "",
    dayOfWeek: "6",
    startTime: "08:30",
    endTime: "10:30",
    monthlyFee: "2500",
  });

  const [assignInstByTeacher, setAssignInstByTeacher] = useState<
    Record<string, string>
  >({});
  const [enrollClassByStudent, setEnrollClassByStudent] = useState<
    Record<string, string>
  >({});

  async function callGolden(
    payload: Record<string, unknown>,
    successMsg: string
  ) {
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

  const activeInst = institutes.find((i) => i.id === selectedInstituteId);
  const instHalls = classrooms.filter(
    (h) => h.institute_id === selectedInstituteId
  );
  const instClasses = classes.filter(
    (c) => c.institute_id === selectedInstituteId
  );
  const instTeachers = teachers.filter((t) =>
    t.affiliations.some((a) => a.institute_id === selectedInstituteId)
  );
  const instStudents = students.filter((s) =>
    s.enrollments.some((e) => e.institute_id === selectedInstituteId)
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
              Full platform control over every Institute, Classroom, Class,
              Teacher, and Student. Passwords remain encrypted and hidden.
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

      {/* INSTITUTE DEEP MANAGEMENT VIEW */}
      {activeInst ? (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-xl border border-amber-400/40 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setSelectedInstituteId(null)}
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">
                  {activeInst.name}
                </h2>
                <p className="text-xs text-[#475569]">
                  Admin: {activeInst.admin_name}
                  {activeInst.address ? ` • ${activeInst.address}` : ""}
                  {activeInst.contact_info
                    ? ` • ${activeInst.contact_info}`
                    : ""}
                </p>
              </div>
            </div>

            <div className="inline-flex flex-wrap rounded-xl border border-amber-400/35 bg-[#F8FAFC] p-1 text-xs">
              {(["classrooms", "classes", "teachers", "students"] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setInstSubTab(st)}
                    className={`rounded-lg px-3 py-1.5 font-semibold capitalize cursor-pointer ${
                      instSubTab === st
                        ? "bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950"
                        : "text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    {st} (
                    {st === "classrooms"
                      ? instHalls.length
                      : st === "classes"
                      ? instClasses.length
                      : st === "teachers"
                      ? instTeachers.length
                      : instStudents.length}
                    )
                  </button>
                )
              )}
            </div>
          </div>

          {/* Subtab 1: Institute Classrooms */}
          {instSubTab === "classrooms" && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="rounded-xl border border-amber-400/35 bg-white p-5 lg:col-span-4 h-fit">
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Add Classroom
                </h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await callGolden(
                      {
                        action: "create_classroom",
                        instituteId: activeInst.id,
                        nameOrNumber: newHallName,
                        maxCapacity: Number(newHallCap),
                        facilities: newHallFac,
                      },
                      `Added classroom "${newHallName}".`
                    );
                    if (ok) setNewHallName("");
                  }}
                  className="mt-3 space-y-3"
                >
                  <Input
                    value={newHallName}
                    onChange={(e) => setNewHallName(e.target.value)}
                    placeholder="Hall Name (e.g. Hall 05)"
                    required
                  />
                  <Input
                    type="number"
                    min={1}
                    value={newHallCap}
                    onChange={(e) => setNewHallCap(e.target.value)}
                    placeholder="Max Capacity"
                    required
                  />
                  <Input
                    value={newHallFac}
                    onChange={(e) => setNewHallFac(e.target.value)}
                    placeholder="Projector, AC, Whiteboard"
                  />
                  <Button type="submit" disabled={busy} className="w-full">
                    <Plus className="h-4 w-4" /> Add Classroom
                  </Button>
                </form>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-8">
                {instHalls.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-amber-400/35 bg-white p-4"
                  >
                    {editHallId === h.id ? (
                      <div className="space-y-2">
                        <Input
                          value={editHallForm.nameOrNumber}
                          onChange={(e) =>
                            setEditHallForm((p) => ({
                              ...p,
                              nameOrNumber: e.target.value,
                            }))
                          }
                        />
                        <Input
                          type="number"
                          value={editHallForm.maxCapacity}
                          onChange={(e) =>
                            setEditHallForm((p) => ({
                              ...p,
                              maxCapacity: e.target.value,
                            }))
                          }
                        />
                        <Input
                          value={editHallForm.facilities}
                          onChange={(e) =>
                            setEditHallForm((p) => ({
                              ...p,
                              facilities: e.target.value,
                            }))
                          }
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={async () => {
                              const ok = await callGolden(
                                {
                                  action: "update_classroom",
                                  id: h.id,
                                  ...editHallForm,
                                },
                                "Classroom updated."
                              );
                              if (ok) setEditHallId(null);
                            }}
                          >
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditHallId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-sm font-bold text-[#0F172A]">
                            {h.name_or_number}
                          </p>
                          <p className="text-xs text-[#475569]">
                            Max Capacity: {h.max_capacity}
                          </p>
                          <p className="mt-1 text-[11px] text-[#475569]">
                            {h.facilities.join(" • ")}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditHallId(h.id);
                              setEditHallForm({
                                nameOrNumber: h.name_or_number,
                                maxCapacity: String(h.max_capacity),
                                facilities: h.facilities.join(", "),
                              });
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-rose-600"
                            onClick={() =>
                              callGolden(
                                { action: "delete_classroom", id: h.id },
                                "Classroom deleted."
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

          {/* Subtab 2: Institute Classes */}
          {instSubTab === "classes" && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="rounded-xl border border-amber-400/35 bg-white p-5 lg:col-span-4 h-fit">
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Create Class in {activeInst.name}
                </h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const tid = newCls.teacherId || teachers[0]?.id;
                    if (!tid) return;
                    const ok = await callGolden(
                      {
                        action: "create_class",
                        instituteId: activeInst.id,
                        ...newCls,
                        teacherId: tid,
                      },
                      `Created class "${newCls.title}".`
                    );
                    if (ok)
                      setNewCls((p) => ({ ...p, title: "", subject: "" }));
                  }}
                  className="mt-3 space-y-2.5"
                >
                  <Input
                    value={newCls.title}
                    onChange={(e) =>
                      setNewCls((p) => ({ ...p, title: e.target.value }))
                    }
                    placeholder="Class Title"
                    required
                  />
                  <Input
                    value={newCls.subject}
                    onChange={(e) =>
                      setNewCls((p) => ({ ...p, subject: e.target.value }))
                    }
                    placeholder="Subject"
                    required
                  />
                  <Select
                    value={newCls.teacherId || teachers[0]?.id || ""}
                    onChange={(e) =>
                      setNewCls((p) => ({ ...p, teacherId: e.target.value }))
                    }
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        Teacher: {t.full_name}
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={newCls.classroomId || instHalls[0]?.id || ""}
                    onChange={(e) =>
                      setNewCls((p) => ({ ...p, classroomId: e.target.value }))
                    }
                  >
                    <option value="">Hall TBA</option>
                    {instHalls.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name_or_number} (Cap {h.max_capacity})
                      </option>
                    ))}
                  </Select>
                  <div className="grid grid-cols-3 gap-2">
                    <Select
                      value={newCls.dayOfWeek}
                      onChange={(e) =>
                        setNewCls((p) => ({ ...p, dayOfWeek: e.target.value }))
                      }
                    >
                      {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                        <option key={d} value={d}>
                          {getDayName(d).slice(0, 3)}
                        </option>
                      ))}
                    </Select>
                    <Input
                      type="time"
                      value={newCls.startTime}
                      onChange={(e) =>
                        setNewCls((p) => ({ ...p, startTime: e.target.value }))
                      }
                    />
                    <Input
                      type="time"
                      value={newCls.endTime}
                      onChange={(e) =>
                        setNewCls((p) => ({ ...p, endTime: e.target.value }))
                      }
                    />
                  </div>
                  <Input
                    type="number"
                    value={newCls.monthlyFee}
                    onChange={(e) =>
                      setNewCls((p) => ({ ...p, monthlyFee: e.target.value }))
                    }
                    placeholder="Monthly Fee"
                  />
                  <Button type="submit" disabled={busy} className="w-full">
                    <Plus className="h-4 w-4" /> Create Class
                  </Button>
                </form>
              </div>

              <div className="space-y-3 lg:col-span-8">
                {instClasses.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-amber-400/35 bg-white p-4"
                  >
                    {editClsId === c.id ? (
                      <div className="space-y-2.5">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Input
                            value={editClsForm.title}
                            onChange={(e) =>
                              setEditClsForm((p) => ({
                                ...p,
                                title: e.target.value,
                              }))
                            }
                          />
                          <Input
                            value={editClsForm.subject}
                            onChange={(e) =>
                              setEditClsForm((p) => ({
                                ...p,
                                subject: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Select
                            value={editClsForm.teacherId}
                            onChange={(e) =>
                              setEditClsForm((p) => ({
                                ...p,
                                teacherId: e.target.value,
                              }))
                            }
                          >
                            {teachers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.full_name}
                              </option>
                            ))}
                          </Select>
                          <Select
                            value={editClsForm.classroomId}
                            onChange={(e) =>
                              setEditClsForm((p) => ({
                                ...p,
                                classroomId: e.target.value,
                              }))
                            }
                          >
                            <option value="">Hall TBA</option>
                            {instHalls.map((h) => (
                              <option key={h.id} value={h.id}>
                                {h.name_or_number}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          <Select
                            value={editClsForm.dayOfWeek}
                            onChange={(e) =>
                              setEditClsForm((p) => ({
                                ...p,
                                dayOfWeek: e.target.value,
                              }))
                            }
                          >
                            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                              <option key={d} value={d}>
                                {getDayName(d).slice(0, 3)}
                              </option>
                            ))}
                          </Select>
                          <Input
                            type="time"
                            value={editClsForm.startTime}
                            onChange={(e) =>
                              setEditClsForm((p) => ({
                                ...p,
                                startTime: e.target.value,
                              }))
                            }
                          />
                          <Input
                            type="time"
                            value={editClsForm.endTime}
                            onChange={(e) =>
                              setEditClsForm((p) => ({
                                ...p,
                                endTime: e.target.value,
                              }))
                            }
                          />
                          <Input
                            type="number"
                            value={editClsForm.monthlyFee}
                            onChange={(e) =>
                              setEditClsForm((p) => ({
                                ...p,
                                monthlyFee: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={async () => {
                              const ok = await callGolden(
                                {
                                  action: "update_class",
                                  id: c.id,
                                  ...editClsForm,
                                },
                                "Class updated."
                              );
                              if (ok) setEditClsId(null);
                            }}
                          >
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditClsId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                          <div>
                            <p className="text-sm font-bold text-[#0F172A]">
                              {c.title}{" "}
                              <span className="text-xs font-normal text-[#475569]">
                                ({c.subject})
                              </span>
                            </p>
                            <p className="text-xs font-medium text-[#4F46E5]">
                              Teacher: {c.teacher_name}
                            </p>
                            <p className="text-xs text-[#475569]">
                              {c.hall_name} • {getDayName(c.day_of_week)}{" "}
                              {formatTime12h(c.start_time)}–
                              {formatTime12h(c.end_time)} •{" "}
                              {formatCurrency(c.monthly_fee)} • {c.enrolled_count}{" "}
                              students
                            </p>
                          </div>
                          <TeacherAvatar
                            name={c.teacher_name}
                            avatarUrl={c.teacher_avatar_url}
                            size="md"
                          />
                        </div>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditClsId(c.id);
                              setEditClsForm({
                                title: c.title,
                                subject: c.subject,
                                teacherId: c.teacher_id,
                                classroomId: c.classroom_id ?? "",
                                dayOfWeek: String(c.day_of_week),
                                startTime: c.start_time.slice(0, 5),
                                endTime: c.end_time.slice(0, 5),
                                monthlyFee: String(c.monthly_fee),
                              });
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              callGolden(
                                { action: "delete_class", id: c.id },
                                `Deleted class "${c.title}".`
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

          {/* Subtab 3: Institute Teachers */}
          {instSubTab === "teachers" && (
            <div className="space-y-3">
              {instTeachers.length === 0 ? (
                <p className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-xs text-[#475569]">
                  No teachers joined {activeInst.name} yet. Assign one from the
                  Teachers tab.
                </p>
              ) : (
                instTeachers.map((t) => {
                  const aff = t.affiliations.find(
                    (a) => a.institute_id === activeInst.id
                  );
                  return (
                    <div
                      key={t.id}
                      className="flex flex-col gap-3 rounded-xl border border-amber-400/35 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-[#0F172A]">
                            {t.full_name}
                          </p>
                          {t.subject && (
                            <Badge variant="indigo">{t.subject}</Badge>
                          )}
                          <Badge
                            variant={
                              aff?.status === "active" ? "emerald" : "amber"
                            }
                          >
                            {aff?.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-[#475569]">
                          {t.email} {t.phone ? `• ${t.phone}` : ""}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {aff && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              callGolden(
                                {
                                  action: "remove_teacher_affiliation",
                                  affiliationId: aff.id,
                                },
                                `Removed ${t.full_name} from ${activeInst.name}.`
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove from
                            Institute
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Subtab 4: Institute Students */}
          {instSubTab === "students" && (
            <div className="space-y-3">
              {instStudents.length === 0 ? (
                <p className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-xs text-[#475569]">
                  No students enrolled at {activeInst.name} yet.
                </p>
              ) : (
                instStudents.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-amber-400/35 bg-white p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-[#0F172A]">
                            {s.full_name}
                          </p>
                          <Badge variant="sky" className="font-mono-num">
                            {s.qr_code_token}
                          </Badge>
                          <Badge variant="emerald">
                            Att: {s.attendance_summary}
                          </Badge>
                        </div>
                        <p className="text-xs text-[#475569]">
                          {s.email} {s.phone ? `• ${s.phone}` : ""}
                          {s.guardian_contact
                            ? ` • Guardian: ${s.guardian_contact}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-2">
                      {s.enrollments
                        .filter((e) => e.institute_id === activeInst.id)
                        .map((en) => (
                          <span
                            key={en.id}
                            className="inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs"
                          >
                            <span>
                              <strong>{en.class_title}</strong> ({en.teacher_name}
                              ) • {en.admission_status} • {en.fee_status}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                callGolden(
                                  {
                                    action: "update_enrollment",
                                    enrollmentId: en.id,
                                    status:
                                      en.admission_status === "active"
                                        ? "suspended"
                                        : "active",
                                    isFreeCard: en.is_free_card,
                                  },
                                  "Updated admission status."
                                )
                              }
                              className="text-[#4F46E5] hover:underline cursor-pointer"
                            >
                              Toggle Status
                            </button>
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
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </span>
                        ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      ) : (
        <>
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
                              setEditInstForm((p) => ({
                                ...p,
                                name: e.target.value,
                              }))
                            }
                            placeholder="Name"
                          />
                          <Input
                            value={editInstForm.address}
                            onChange={(e) =>
                              setEditInstForm((p) => ({
                                ...p,
                                address: e.target.value,
                              }))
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            size="sm"
                            onClick={() => setSelectedInstituteId(inst.id)}
                          >
                            <Settings2 className="h-3.5 w-3.5" /> Manage
                            Institute
                          </Button>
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
                            setEditUserForm((p) => ({
                              ...p,
                              fullName: e.target.value,
                            }))
                          }
                          placeholder="Full Name"
                        />
                        <Input
                          value={editUserForm.email}
                          onChange={(e) =>
                            setEditUserForm((p) => ({
                              ...p,
                              email: e.target.value,
                            }))
                          }
                          placeholder="Email"
                        />
                        <Input
                          value={editUserForm.phone}
                          onChange={(e) =>
                            setEditUserForm((p) => ({
                              ...p,
                              phone: e.target.value,
                            }))
                          }
                          placeholder="Phone"
                        />
                        <Input
                          value={editUserForm.subject}
                          onChange={(e) =>
                            setEditUserForm((p) => ({
                              ...p,
                              subject: e.target.value,
                            }))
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
                              {
                                action: "update_user",
                                userId: t.id,
                                ...editUserForm,
                              },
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
                          {t.subject && (
                            <Badge variant="indigo">{t.subject}</Badge>
                          )}
                          <Badge variant="neutral">
                            {t.classes.length} class(es)
                          </Badge>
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
                        value={
                          assignInstByTeacher[t.id] ?? institutes[0]?.id ?? ""
                        }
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
                            setEditUserForm((p) => ({
                              ...p,
                              fullName: e.target.value,
                            }))
                          }
                          placeholder="Full Name"
                        />
                        <Input
                          value={editUserForm.email}
                          onChange={(e) =>
                            setEditUserForm((p) => ({
                              ...p,
                              email: e.target.value,
                            }))
                          }
                          placeholder="Email"
                        />
                        <Input
                          value={editUserForm.phone}
                          onChange={(e) =>
                            setEditUserForm((p) => ({
                              ...p,
                              phone: e.target.value,
                            }))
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
                              {
                                action: "update_user",
                                userId: s.id,
                                ...editUserForm,
                              },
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
                              <strong>{en.class_title}</strong> ({en.teacher_name}{" "}
                              • {en.institute_name}) — {en.admission_status} •{" "}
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
                        value={
                          enrollClassByStudent[s.id] ?? classes[0]?.id ?? ""
                        }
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
                              classId:
                                enrollClassByStudent[s.id] ?? classes[0]?.id,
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
                      <span className="font-semibold text-[#475569]">
                        Exams:
                      </span>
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
        </>
      )}
    </div>
  );
}
