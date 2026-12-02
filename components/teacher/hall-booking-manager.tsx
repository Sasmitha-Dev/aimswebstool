"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarPlus, CheckCircle2, XCircle } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatTime12h, getDayName } from "@/lib/utils";

interface HallOption {
  id: string;
  institute_id: string;
  institute_name: string;
  name_or_number: string;
  max_capacity: number;
}

interface TeacherClassOption {
  id: string;
  institute_id: string;
  title: string;
  enrolled_count: number;
}

interface BookingItem {
  id: string;
  classroom_id: string;
  hall_name: string;
  institute_name: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  purpose: string;
  status: string;
  teacher_id: string;
}

interface RegularSlot {
  classroom_id: string | null;
  title: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

export function HallBookingManager({
  teacherId,
  halls,
  classes,
  bookings,
  regularClasses,
}: {
  teacherId: string;
  halls: HallOption[];
  classes: TeacherClassOption[];
  bookings: BookingItem[];
  regularClasses: RegularSlot[];
}) {
  const router = useRouter();
  const [classroomId, setClassroomId] = useState(halls[0]?.id ?? "");
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [bookingDate, setBookingDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [startTime, setStartTime] = useState("15:00");
  const [endTime, setEndTime] = useState("17:00");
  const [purpose, setPurpose] = useState("Extra Revision Seminar");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const selectedHall = halls.find((h) => h.id === classroomId);
  const selectedClass = classes.find((c) => c.id === classId);
  const capacityWarning =
    selectedHall &&
    selectedClass &&
    selectedClass.enrolled_count > selectedHall.max_capacity;

  const selectedDow = bookingDate ? new Date(`${bookingDate}T00:00:00`).getDay() : -1;

  const hallOccupiedSlots = useMemo(() => {
    if (!classroomId) return [];
    const regular = regularClasses
      .filter((r) => r.classroom_id === classroomId && r.day_of_week === selectedDow)
      .map((r) => ({
        label: `Regular: ${r.title}`,
        time: `${formatTime12h(r.start_time)} – ${formatTime12h(r.end_time)}`,
      }));
    const extra = bookings
      .filter(
        (b) =>
          b.classroom_id === classroomId &&
          b.booking_date === bookingDate &&
          b.status === "confirmed"
      )
      .map((b) => ({
        label: `Booked: ${b.purpose}`,
        time: `${formatTime12h(b.start_time)} – ${formatTime12h(b.end_time)}`,
      }));
    return [...regular, ...extra];
  }, [classroomId, bookingDate, selectedDow, regularClasses, bookings]);

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!selectedHall) return;
    setSubmitting(true);

    const supabase = createClient();
    const { error } = await supabase.from("hall_bookings").insert({
      classroom_id: selectedHall.id,
      institute_id: selectedHall.institute_id,
      teacher_id: teacherId,
      class_id: classId || null,
      booking_date: bookingDate,
      start_time: `${startTime}:00`,
      end_time: `${endTime}:00`,
      purpose: purpose.trim(),
      status: "confirmed",
    });

    if (error) {
      setMsg({
        type: "err",
        text:
          error.message.includes("no_overlapping_hall_bookings") ||
          error.message.includes("already occupied")
            ? "Conflict detected: This classroom is already booked or has a scheduled class in that time slot."
            : error.message,
      });
    } else {
      setMsg({
        type: "ok",
        text: `Confirmed booking for ${selectedHall.name_or_number} on ${bookingDate}.`,
      });
      router.refresh();
    }
    setSubmitting(false);
  }

  async function cancelBooking(id: string) {
    const supabase = createClient();
    await supabase
      .from("hall_bookings")
      .update({ status: "cancelled" })
      .eq("id", id);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Hall Availability & Extra Class Booking
        </h1>
        <p className="text-xs text-[#475569]">
          Check real-time hall occupancy, verify seating capacity against your
          class size, and book extra seminars without conflicts.
        </p>
      </div>

      {msg && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs ${
            msg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {msg.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Book a Free Hall</CardTitle>
            <CardDescription>
              Protected by database-level GiST overlap exclusion
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleBook} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Classroom / Hall
                </label>
                <Select
                  value={classroomId}
                  onChange={(e) => setClassroomId(e.target.value)}
                >
                  {halls.length === 0 ? (
                    <option value="">No halls available</option>
                  ) : (
                    halls.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.institute_name} — {h.name_or_number} (Cap:{" "}
                        {h.max_capacity})
                      </option>
                    ))
                  )}
                </Select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  For Class (Capacity Check)
                </label>
                <Select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                >
                  <option value="">General Seminar / Unlinked</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.enrolled_count} students)
                    </option>
                  ))}
                </Select>
              </div>

              {capacityWarning && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Capacity warning: {selectedClass?.title} has{" "}
                    <strong>{selectedClass?.enrolled_count}</strong> students,
                    exceeding {selectedHall?.name_or_number}&apos;s capacity of{" "}
                    <strong>{selectedHall?.max_capacity}</strong>.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Date</label>
                  <Input
                    type="date"
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Start</label>
                  <Input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">End</label>
                  <Input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Purpose</label>
                <Input
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Extra Revision / Mock Exam"
                  required
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={submitting || !classroomId}
              >
                <CalendarPlus className="h-4 w-4" />
                {submitting ? "Checking & Booking..." : "Confirm Hall Booking"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>
                Occupied Slots on {bookingDate} ({getDayName(selectedDow)})
              </CardTitle>
              <CardDescription>
                Existing classes and bookings in{" "}
                {selectedHall?.name_or_number ?? "selected hall"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {hallOccupiedSlots.length === 0 ? (
                <p className="py-4 text-center text-xs text-emerald-700">
                  This hall is completely free on {bookingDate}.
                </p>
              ) : (
                <ul className="divide-y divide-[#E2E8F0]">
                  {hallOccupiedSlots.map((slot, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between py-2.5 text-xs"
                    >
                      <span className="font-medium text-[#0F172A]">
                        {slot.label}
                      </span>
                      <span className="font-mono-num text-[#475569]">
                        {slot.time}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Your Upcoming Extra Bookings</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[#E2E8F0]">
              {bookings.filter((b) => b.teacher_id === teacherId).length === 0 ? (
                <p className="py-4 text-center text-xs text-[#475569]">
                  No extra hall bookings yet.
                </p>
              ) : (
                bookings
                  .filter((b) => b.teacher_id === teacherId)
                  .map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#0F172A]">
                          {b.purpose}
                        </p>
                        <p className="text-xs text-[#475569]">
                          {b.institute_name} • {b.hall_name} •{" "}
                          <span className="font-mono-num">
                            {b.booking_date} {formatTime12h(b.start_time)}–
                            {formatTime12h(b.end_time)}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            b.status === "confirmed" ? "emerald" : "neutral"
                          }
                        >
                          {b.status}
                        </Badge>
                        {b.status === "confirmed" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => cancelBooking(b.id)}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
