"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Plus } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatTime12h, getDayName } from "@/lib/utils";
import type { Classroom, HallBooking } from "@/lib/types";

interface ScheduledSlot {
  id: string;
  classroom_id: string | null;
  title: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  teacher_name: string;
}

export function ClassroomsManager({
  instituteId,
  classrooms,
  scheduledClasses,
  bookings,
}: {
  instituteId: string;
  classrooms: Classroom[];
  scheduledClasses: ScheduledSlot[];
  bookings: (HallBooking & { teacher_name?: string; hall_name?: string })[];
}) {
  const router = useRouter();
  const [nameOrNumber, setNameOrNumber] = useState("");
  const [maxCapacity, setMaxCapacity] = useState("40");
  const [facilities, setFacilities] = useState("Projector, Whiteboard, AC");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAddClassroom(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const supabase = createClient();

    const { error: insertErr } = await supabase.from("classrooms").insert({
      institute_id: instituteId,
      name_or_number: nameOrNumber.trim(),
      max_capacity: Number(maxCapacity),
      facilities: facilities
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      is_active: true,
    });

    if (insertErr) {
      setError(insertErr.message);
      setSaving(false);
      return;
    }

    setNameOrNumber("");
    setSaving(false);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Classrooms & Hall Occupancy
        </h1>
        <p className="text-xs text-[#475569]">
          Configure hall capacities and monitor real-time recurring and extra
          class bookings.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Add Classroom / Hall</CardTitle>
            <CardDescription>
              Define room identifier, seating capacity, and equipment
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}
            <form onSubmit={handleAddClassroom} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                  Hall Name or Number
                </label>
                <Input
                  value={nameOrNumber}
                  onChange={(e) => setNameOrNumber(e.target.value)}
                  placeholder="Hall 05 / Auditorium A"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                  Max Student Capacity
                </label>
                <Input
                  type="number"
                  min={1}
                  value={maxCapacity}
                  onChange={(e) => setMaxCapacity(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                  Facilities (comma-separated)
                </label>
                <Input
                  value={facilities}
                  onChange={(e) => setFacilities(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={saving}>
                <Plus className="h-4 w-4" />
                {saving ? "Adding..." : "Add Classroom"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-4 sm:grid-cols-2">
            {classrooms.map((hall) => {
              const hallClasses = scheduledClasses.filter(
                (c) => c.classroom_id === hall.id
              );
              const hallExtra = bookings.filter(
                (b) => b.classroom_id === hall.id && b.status === "confirmed"
              );

              return (
                <Card key={hall.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#4F46E5]" />
                        <CardTitle>{hall.name_or_number}</CardTitle>
                      </div>
                      <Badge variant="neutral">
                        Cap: {hall.max_capacity}
                      </Badge>
                    </div>
                    {hall.facilities && hall.facilities.length > 0 && (
                      <CardDescription>
                        {hall.facilities.join(" • ")}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                        Weekly Classes ({hallClasses.length})
                      </p>
                      {hallClasses.length === 0 ? (
                        <p className="mt-1 text-xs text-slate-400">
                          No weekly classes assigned
                        </p>
                      ) : (
                        <ul className="mt-1.5 space-y-1 text-xs">
                          {hallClasses.map((c) => (
                            <li
                              key={c.id}
                              className="flex items-center justify-between text-[#0F172A]"
                            >
                              <span className="truncate pr-2">{c.title}</span>
                              <span className="font-mono-num shrink-0 text-[11px] text-[#475569]">
                                {getDayName(c.day_of_week).slice(0, 3)}{" "}
                                {formatTime12h(c.start_time)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {hallExtra.length > 0 && (
                      <div className="border-t border-[#E2E8F0] pt-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                          Extra Bookings ({hallExtra.length})
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs">
                          {hallExtra.map((b) => (
                            <li
                              key={b.id}
                              className="flex items-center justify-between text-[#0F172A]"
                            >
                              <span className="truncate pr-2">{b.purpose}</span>
                              <span className="font-mono-num shrink-0 text-[11px] text-[#4F46E5]">
                                {b.booking_date} {formatTime12h(b.start_time)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
