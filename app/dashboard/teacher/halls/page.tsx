import { requireRole } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { HallBookingManager } from "@/components/teacher/hall-booking-manager";

export default async function TeacherHallsPage() {
  const { userId } = await requireRole("teacher");
  const supabase = await createClient();

  const { data: affiliations } = await supabase
    .from("institute_teachers")
    .select("institute_id, institutes(name)")
    .eq("teacher_id", userId)
    .eq("status", "active");

  const instIds = (affiliations ?? []).map((a) => a.institute_id);

  const [
    { data: classrooms },
    { data: myClasses },
    { data: bookings },
    { data: allInstituteClasses },
  ] =
    instIds.length > 0
      ? await Promise.all([
          supabase
            .from("classrooms")
            .select("id, institute_id, name_or_number, max_capacity, institutes(name)")
            .in("institute_id", instIds)
            .eq("is_active", true)
            .order("name_or_number"),
          supabase
            .from("classes")
            .select("id, institute_id, title")
            .eq("teacher_id", userId)
            .eq("is_active", true),
          supabase
            .from("hall_bookings")
            .select("id, classroom_id, teacher_id, booking_date, start_time, end_time, purpose, status, classrooms(name_or_number), institutes(name)")
            .in("institute_id", instIds)
            .gte("booking_date", new Date().toISOString().slice(0, 10))
            .order("booking_date"),
          supabase
            .from("classes")
            .select("classroom_id, title, day_of_week, start_time, end_time")
            .in("institute_id", instIds)
            .eq("is_active", true),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const myClassIds = (myClasses ?? []).map((c) => c.id);
  const { data: enrollments } =
    myClassIds.length > 0
      ? await supabase
          .from("enrollments")
          .select("class_id")
          .in("class_id", myClassIds)
          .eq("status", "active")
      : { data: [] };

  const halls = (classrooms ?? []).map((h) => ({
    id: h.id,
    institute_id: h.institute_id,
    institute_name:
      (h.institutes as { name?: string } | null)?.name ?? "Institute",
    name_or_number: h.name_or_number,
    max_capacity: h.max_capacity,
  }));

  const classOptions = (myClasses ?? []).map((c) => ({
    id: c.id,
    institute_id: c.institute_id,
    title: c.title,
    enrolled_count: (enrollments ?? []).filter((e) => e.class_id === c.id)
      .length,
  }));

  const bookingItems = (bookings ?? []).map((b) => ({
    id: b.id,
    classroom_id: b.classroom_id,
    teacher_id: b.teacher_id,
    hall_name:
      (b.classrooms as { name_or_number?: string } | null)?.name_or_number ??
      "Hall",
    institute_name:
      (b.institutes as { name?: string } | null)?.name ?? "Institute",
    booking_date: b.booking_date,
    start_time: b.start_time,
    end_time: b.end_time,
    purpose: b.purpose,
    status: b.status,
  }));

  return (
    <HallBookingManager
      teacherId={userId}
      halls={halls}
      classes={classOptions}
      bookings={bookingItems}
      regularClasses={allInstituteClasses ?? []}
    />
  );
}
