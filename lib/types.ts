export type UserRole = "institute_admin" | "teacher" | "student" | "golden_admin";

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  subject?: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface Institute {
  id: string;
  admin_id: string;
  name: string;
  slug: string;
  address: string | null;
  contact_info: string | null;
  logo_url: string | null;
  created_at: string;
}

export interface Classroom {
  id: string;
  institute_id: string;
  name_or_number: string;
  max_capacity: number;
  facilities: string[] | null;
  is_active: boolean;
}

export interface InstituteTeacher {
  id: string;
  institute_id: string;
  teacher_id: string;
  status: "active" | "pending";
  joined_at: string;
  profiles?: Profile;
  institutes?: Institute;
}

export interface ClassItem {
  id: string;
  institute_id: string;
  teacher_id: string;
  classroom_id: string | null;
  title: string;
  subject: string;
  monthly_fee: number;
  day_of_week: number; // 0 = Sun .. 6 = Sat
  start_time: string; // HH:MM:SS
  end_time: string; // HH:MM:SS
  is_active: boolean;
  institutes?: Institute;
  profiles?: Profile;
  classrooms?: Classroom;
}

export interface StudentRecord {
  id: string;
  qr_code_token: string;
  guardian_contact: string | null;
  profiles?: Profile;
}

export interface Enrollment {
  id: string;
  student_id: string;
  class_id: string;
  institute_id: string;
  is_free_card: boolean;
  free_card_issued_by: string | null;
  status: "active" | "suspended" | "completed";
  enrolled_at: string;
  classes?: ClassItem;
  institutes?: Institute;
  students?: StudentRecord & { profiles?: Profile };
}

export interface AttendanceRecord {
  id: string;
  student_id: string;
  class_id: string;
  institute_id: string;
  date: string;
  check_in_time: string | null;
  marked_by: string | null;
  status: "present" | "late" | "absent";
  classes?: ClassItem;
  institutes?: Institute;
}

export interface FeePayment {
  id: string;
  student_id: string;
  class_id: string;
  institute_id: string;
  billing_month: string; // YYYY-MM
  amount: number;
  status: "paid" | "unpaid" | "free_card";
  receipt_number: string;
  paid_at: string | null;
  classes?: ClassItem;
  institutes?: Institute;
}

export interface Exam {
  id: string;
  class_id: string;
  teacher_id: string;
  title: string;
  exam_date: string;
  max_marks: number;
  classes?: ClassItem;
}

export interface ExamResult {
  id: string;
  exam_id: string;
  student_id: string;
  marks: number;
  grade: string | null;
  remarks: string | null;
  is_published: boolean;
  exams?: Exam;
}

export interface HallBooking {
  id: string;
  classroom_id: string;
  institute_id: string;
  teacher_id: string;
  class_id: string | null;
  booking_date: string;
  start_time: string;
  end_time: string;
  purpose: string;
  status: "confirmed" | "cancelled";
  classrooms?: Classroom;
  institutes?: Institute;
  classes?: ClassItem;
}

export interface Notice {
  id: string;
  sender_id: string;
  institute_id: string;
  class_id: string | null;
  target_audience: "institute" | "class_students" | "all";
  title: string;
  content: string;
  created_at: string;
  profiles?: Profile;
  classes?: ClassItem;
  institutes?: Institute;
}

export interface MonthlyReport {
  id: string;
  institute_id: string;
  report_month: string;
  total_revenue: number;
  total_attendance_rate: number;
  active_students: number;
  report_payload: {
    unpaid_balance?: number;
    free_card_count?: number;
    class_breakdown?: Array<{
      class_id: string;
      title: string;
      subject: string;
      enrolled: number;
      collected: number;
      unpaid: number;
      attendance_rate: number;
    }>;
  };
  generated_at: string;
}
