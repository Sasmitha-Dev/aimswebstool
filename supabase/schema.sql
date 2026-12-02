-- ============================================================================
-- AIMS (Academic Institute Management System) - Complete PostgreSQL Schema
-- Multi-tenant SaaS with Strict Row Level Security (RLS), Overlap Prevention,
-- Automated User Provisioning, and pg_cron Scheduled Edge Function Hooks.
-- ============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- 2. CUSTOM TYPES / ENUMS
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('institute_admin', 'teacher', 'student', 'golden_admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'golden_admin';

DO $$ BEGIN
  CREATE TYPE teacher_affiliation_status AS ENUM ('active', 'pending');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE enrollment_status AS ENUM ('active', 'suspended', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE attendance_status AS ENUM ('present', 'late', 'absent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE fee_status AS ENUM ('paid', 'unpaid', 'free_card');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE booking_status AS ENUM ('confirmed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE notice_audience AS ENUM ('institute', 'class_students', 'all');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. TABLES

-- Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'student',
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS subject TEXT;

-- Institutes (Owned by an institute_admin)
CREATE TABLE IF NOT EXISTS public.institutes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admin_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  address TEXT,
  contact_info TEXT,
  logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Classrooms / Halls inside an Institute
CREATE TABLE IF NOT EXISTS public.classrooms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  name_or_number TEXT NOT NULL,
  max_capacity INTEGER NOT NULL CHECK (max_capacity > 0),
  facilities TEXT[] DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (institute_id, name_or_number)
);

-- Many-to-Many: Teachers affiliated with Institutes
CREATE TABLE IF NOT EXISTS public.institute_teachers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status teacher_affiliation_status NOT NULL DEFAULT 'pending',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (institute_id, teacher_id)
);

-- Classes / Courses
CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  monthly_fee NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (monthly_fee >= 0),
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CHECK (end_time > start_time)
);

-- Students (1:1 extension of profiles for student-specific attributes & QR pass)
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  qr_code_token TEXT NOT NULL UNIQUE DEFAULT ('AIMS-' || UPPER(ENCODE(gen_random_bytes(8), 'hex'))),
  guardian_contact TEXT
);

-- Many-to-Many: Student Enrollments in Classes
CREATE TABLE IF NOT EXISTS public.enrollments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  is_free_card BOOLEAN NOT NULL DEFAULT FALSE,
  free_card_issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status enrollment_status NOT NULL DEFAULT 'active',
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, class_id)
);

-- Attendance Records
CREATE TABLE IF NOT EXISTS public.attendance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  check_in_time TIMESTAMPTZ DEFAULT NOW(),
  marked_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status attendance_status NOT NULL DEFAULT 'present',
  UNIQUE (student_id, class_id, date)
);

-- Fee Payments & Digital Receipts
CREATE TABLE IF NOT EXISTS public.fee_payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  billing_month TEXT NOT NULL CHECK (billing_month ~ '^\d{4}-\d{2}$'),
  amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  status fee_status NOT NULL DEFAULT 'unpaid',
  receipt_number TEXT NOT NULL UNIQUE DEFAULT ('RCP-' || TO_CHAR(NOW(), 'YYYYMM') || '-' || UPPER(ENCODE(gen_random_bytes(4), 'hex'))),
  paid_at TIMESTAMPTZ,
  UNIQUE (student_id, class_id, billing_month)
);

-- Exams
CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  exam_date DATE NOT NULL,
  max_marks NUMERIC(6, 2) NOT NULL DEFAULT 100 CHECK (max_marks > 0)
);

-- Exam Results
CREATE TABLE IF NOT EXISTS public.exam_results (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  marks NUMERIC(6, 2) NOT NULL CHECK (marks >= 0),
  grade TEXT,
  remarks TEXT,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (exam_id, student_id)
);

-- Hall Bookings with Database-Level Overlap Prevention
CREATE TABLE IF NOT EXISTS public.hall_bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  purpose TEXT NOT NULL,
  status booking_status NOT NULL DEFAULT 'confirmed',
  CHECK (end_time > start_time),
  -- GiST Exclusion constraint prevents overlapping confirmed bookings in the same hall
  CONSTRAINT no_overlapping_hall_bookings EXCLUDE USING gist (
    classroom_id WITH =,
    tsrange((booking_date + start_time), (booking_date + end_time), '[)') WITH &&
  ) WHERE (status = 'confirmed')
);

-- Notices (Teacher -> Class Students, Teacher -> Institute Admin, Admin -> All)
CREATE TABLE IF NOT EXISTS public.notices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  class_id UUID REFERENCES public.classes(id) ON DELETE CASCADE,
  target_audience notice_audience NOT NULL DEFAULT 'all',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Automated End-of-Month Reports
CREATE TABLE IF NOT EXISTS public.monthly_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  report_month TEXT NOT NULL CHECK (report_month ~ '^\d{4}-\d{2}$'),
  total_revenue NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_attendance_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
  active_students INTEGER NOT NULL DEFAULT 0,
  report_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (institute_id, report_month)
);

-- 1-Hour Class Reminders Log (populated by class-reminder-cron Edge Function)
CREATE TABLE IF NOT EXISTS public.class_reminders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  reminder_date DATE NOT NULL DEFAULT CURRENT_DATE,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, class_id, reminder_date)
);

-- Special Events Feed (Institute -> Teachers & Students)
CREATE TABLE IF NOT EXISTS public.institute_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id UUID NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  event_date DATE,
  event_time TIME,
  location TEXT,
  category TEXT NOT NULL DEFAULT 'Special Event',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. INDEXES FOR PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_institutes_slug ON public.institutes(slug);
CREATE INDEX IF NOT EXISTS idx_institutes_admin ON public.institutes(admin_id);
CREATE INDEX IF NOT EXISTS idx_classes_institute ON public.classes(institute_id);
CREATE INDEX IF NOT EXISTS idx_classes_teacher ON public.classes(teacher_id);
CREATE INDEX IF NOT EXISTS idx_classes_schedule ON public.classes(day_of_week, start_time);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON public.enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_class ON public.enrollments(class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance(institute_id, date);
CREATE INDEX IF NOT EXISTS idx_fee_payments_month ON public.fee_payments(institute_id, billing_month);
CREATE INDEX IF NOT EXISTS idx_hall_bookings_date ON public.hall_bookings(classroom_id, booking_date);
CREATE INDEX IF NOT EXISTS idx_students_qr ON public.students(qr_code_token);

-- 5. TRIGGERS & FUNCTIONS

-- Prevent hall_bookings from overlapping with regular recurring classes in the same classroom
CREATE OR REPLACE FUNCTION public.check_hall_booking_against_classes()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'confirmed' THEN
    IF EXISTS (
      SELECT 1
      FROM public.classes c
      WHERE c.classroom_id = NEW.classroom_id
        AND c.is_active = TRUE
        AND c.day_of_week = EXTRACT(DOW FROM NEW.booking_date)::SMALLINT
        AND (NEW.start_time, NEW.end_time) OVERLAPS (c.start_time, c.end_time)
    ) THEN
      RAISE EXCEPTION 'Classroom is already occupied by a scheduled recurring class during this time slot.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_hall_booking_classes ON public.hall_bookings;
CREATE TRIGGER trg_check_hall_booking_classes
  BEFORE INSERT OR UPDATE ON public.hall_bookings
  FOR EACH ROW EXECUTE FUNCTION public.check_hall_booking_against_classes();

-- Prevent two active classes from occupying the same classroom on the same day & overlapping time
CREATE OR REPLACE FUNCTION public.check_class_hall_overlap()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_active = TRUE AND NEW.classroom_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1
      FROM public.classes c
      WHERE c.id <> NEW.id
        AND c.institute_id = NEW.institute_id
        AND c.classroom_id = NEW.classroom_id
        AND c.is_active = TRUE
        AND c.day_of_week = NEW.day_of_week
        AND (NEW.start_time, NEW.end_time) OVERLAPS (c.start_time, c.end_time)
    ) THEN
      RAISE EXCEPTION 'This hall already has a scheduled class at that day and time. Please change the day, time, or hall.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_class_hall_overlap ON public.classes;
CREATE TRIGGER trg_check_class_hall_overlap
  BEFORE INSERT OR UPDATE ON public.classes
  FOR EACH ROW EXECUTE FUNCTION public.check_class_hall_overlap();

-- Auto-create profile (and student row if role = 'student') on auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_role user_role;
  v_full_name TEXT;
BEGIN
  v_role := COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'student');
  IF LOWER(NEW.email) = 'sasmithakalpa1@aims.com' THEN
    v_role := 'golden_admin';
  END IF;
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1));

  INSERT INTO public.profiles (id, role, full_name, email, phone, subject)
  VALUES (
    NEW.id,
    v_role,
    v_full_name,
    NEW.email,
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'subject'
  )
  ON CONFLICT (id) DO NOTHING;

  IF v_role = 'student' THEN
    INSERT INTO public.students (id, guardian_contact)
    VALUES (NEW.id, NEW.raw_user_meta_data->>'guardian_contact')
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill profiles/students for any auth.users created before schema.sql was executed
INSERT INTO public.profiles (id, role, full_name, email, phone)
SELECT
  id,
  CASE
    WHEN LOWER(email) = 'sasmithakalpa1@aims.com' THEN 'golden_admin'::user_role
    ELSE COALESCE((raw_user_meta_data->>'role')::user_role, 'student')
  END,
  COALESCE(raw_user_meta_data->>'full_name', SPLIT_PART(email, '@', 1)),
  email,
  raw_user_meta_data->>'phone'
FROM auth.users
ON CONFLICT (id) DO NOTHING;

UPDATE public.profiles SET role = 'golden_admin' WHERE LOWER(email) = 'sasmithakalpa1@aims.com';

INSERT INTO public.students (id, guardian_contact)
SELECT
  id,
  raw_user_meta_data->>'guardian_contact'
FROM auth.users
WHERE COALESCE((raw_user_meta_data->>'role')::user_role, 'student') = 'student'
ON CONFLICT (id) DO NOTHING;

-- 6. RLS HELPER FUNCTIONS (SECURITY DEFINER to prevent policy recursion)

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS user_role AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_golden_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'golden_admin'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_institute_admin(inst_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.institutes
    WHERE id = inst_id AND admin_id = auth.uid()
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_institute_teacher(inst_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.institute_teachers
    WHERE institute_id = inst_id AND teacher_id = auth.uid() AND status = 'active'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_class_teacher(cls_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.classes
    WHERE id = cls_id AND teacher_id = auth.uid()
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_student_in_class(cls_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.enrollments
    WHERE class_id = cls_id AND student_id = auth.uid()
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- 7. ENABLE ROW LEVEL SECURITY ON ALL TABLES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institute_teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hall_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institute_events ENABLE ROW LEVEL SECURITY;

-- 8. STRICT RLS POLICIES

-- PROFILES
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Public can view teacher and admin display profiles" ON public.profiles;
CREATE POLICY "Public can view teacher and admin display profiles" ON public.profiles
  FOR SELECT USING (role IN ('teacher', 'institute_admin'));

DROP POLICY IF EXISTS "Institute admins and teachers can view enrolled student profiles" ON public.profiles;
CREATE POLICY "Institute admins and teachers can view enrolled student profiles" ON public.profiles
  FOR SELECT USING (
    role = 'student' AND (
      EXISTS (
        SELECT 1 FROM public.enrollments e
        JOIN public.institutes i ON i.id = e.institute_id
        WHERE e.student_id = profiles.id AND i.admin_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.enrollments e
        JOIN public.classes c ON c.id = e.class_id
        WHERE e.student_id = profiles.id AND c.teacher_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- INSTITUTES (Publicly readable for SEO directory; writable only by admin_id)
DROP POLICY IF EXISTS "Public can view institutes" ON public.institutes;
CREATE POLICY "Public can view institutes" ON public.institutes
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Institute admins can create institutes" ON public.institutes;
CREATE POLICY "Institute admins can create institutes" ON public.institutes
  FOR INSERT WITH CHECK (auth.uid() = admin_id AND public.get_my_role() = 'institute_admin');

DROP POLICY IF EXISTS "Institute admins can update own institute" ON public.institutes;
CREATE POLICY "Institute admins can update own institute" ON public.institutes
  FOR UPDATE USING (auth.uid() = admin_id) WITH CHECK (auth.uid() = admin_id);

DROP POLICY IF EXISTS "Institute admins can delete own institute" ON public.institutes;
CREATE POLICY "Institute admins can delete own institute" ON public.institutes
  FOR DELETE USING (auth.uid() = admin_id);

-- CLASSROOMS
DROP POLICY IF EXISTS "Public can view active classrooms" ON public.classrooms;
CREATE POLICY "Public can view active classrooms" ON public.classrooms
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Institute admins manage own classrooms" ON public.classrooms;
CREATE POLICY "Institute admins manage own classrooms" ON public.classrooms
  FOR ALL USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

-- INSTITUTE_TEACHERS
DROP POLICY IF EXISTS "Admins, affiliated teachers, and public view active affiliations" ON public.institute_teachers;
CREATE POLICY "Admins, affiliated teachers, and public view active affiliations" ON public.institute_teachers
  FOR SELECT USING (
    status = 'active'
    OR teacher_id = auth.uid()
    OR public.is_institute_admin(institute_id)
  );

DROP POLICY IF EXISTS "Teachers can request affiliation" ON public.institute_teachers;
CREATE POLICY "Teachers can request affiliation" ON public.institute_teachers
  FOR INSERT WITH CHECK (
    teacher_id = auth.uid() AND public.get_my_role() = 'teacher'
  );

DROP POLICY IF EXISTS "Institute admins manage teacher affiliations" ON public.institute_teachers;
CREATE POLICY "Institute admins manage teacher affiliations" ON public.institute_teachers
  FOR ALL USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS "Teachers can remove own institute affiliations" ON public.institute_teachers;
CREATE POLICY "Teachers can remove own institute affiliations" ON public.institute_teachers
  FOR DELETE USING (teacher_id = auth.uid());

-- CLASSES (Publicly readable for SEO course listings; managed by institute admin or assigned teacher)
DROP POLICY IF EXISTS "Public can view active classes" ON public.classes;
CREATE POLICY "Public can view active classes" ON public.classes
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Institute admins manage institute classes" ON public.classes;
CREATE POLICY "Institute admins manage institute classes" ON public.classes
  FOR ALL USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS "Assigned teachers can update own class details" ON public.classes;
CREATE POLICY "Assigned teachers can update own class details" ON public.classes
  FOR UPDATE USING (teacher_id = auth.uid())
  WITH CHECK (teacher_id = auth.uid());

DROP POLICY IF EXISTS "Assigned teachers can delete own classes" ON public.classes;
CREATE POLICY "Assigned teachers can delete own classes" ON public.classes
  FOR DELETE USING (teacher_id = auth.uid());

-- STUDENTS
DROP POLICY IF EXISTS "Students can view and update own student record" ON public.students;
CREATE POLICY "Students can view and update own student record" ON public.students
  FOR ALL USING (id = auth.uid()) WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "Institute admins and teachers can view enrolled students" ON public.students;
CREATE POLICY "Institute admins and teachers can view enrolled students" ON public.students
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.student_id = students.id
        AND (public.is_institute_admin(e.institute_id) OR public.is_class_teacher(e.class_id))
    )
  );

-- ENROLLMENTS
DROP POLICY IF EXISTS "Students view own enrollments" ON public.enrollments;
CREATE POLICY "Students view own enrollments" ON public.enrollments
  FOR SELECT USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Students can enroll themselves" ON public.enrollments;
CREATE POLICY "Students can enroll themselves" ON public.enrollments
  FOR INSERT WITH CHECK (student_id = auth.uid() AND public.get_my_role() = 'student');

DROP POLICY IF EXISTS "Students can unenroll themselves" ON public.enrollments;
CREATE POLICY "Students can unenroll themselves" ON public.enrollments
  FOR DELETE USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Institute admins manage institute enrollments" ON public.enrollments;
CREATE POLICY "Institute admins manage institute enrollments" ON public.enrollments
  FOR ALL USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS "Teachers view and manage free cards for own classes" ON public.enrollments;
CREATE POLICY "Teachers view and manage free cards for own classes" ON public.enrollments
  FOR SELECT USING (public.is_class_teacher(class_id));

DROP POLICY IF EXISTS "Teachers update free card status on own classes" ON public.enrollments;
CREATE POLICY "Teachers update free card status on own classes" ON public.enrollments
  FOR UPDATE USING (public.is_class_teacher(class_id))
  WITH CHECK (public.is_class_teacher(class_id));

-- ATTENDANCE
DROP POLICY IF EXISTS "Students view own attendance" ON public.attendance;
CREATE POLICY "Students view own attendance" ON public.attendance
  FOR SELECT USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Institute admins manage institute attendance" ON public.attendance;
CREATE POLICY "Institute admins manage institute attendance" ON public.attendance
  FOR ALL USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS "Teachers view and mark attendance for own classes" ON public.attendance;
CREATE POLICY "Teachers view and mark attendance for own classes" ON public.attendance
  FOR ALL USING (public.is_class_teacher(class_id))
  WITH CHECK (public.is_class_teacher(class_id));

-- FEE_PAYMENTS
DROP POLICY IF EXISTS "Students view own fee payments" ON public.fee_payments;
CREATE POLICY "Students view own fee payments" ON public.fee_payments
  FOR SELECT USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Institute admins manage institute fee payments" ON public.fee_payments;
CREATE POLICY "Institute admins manage institute fee payments" ON public.fee_payments
  FOR ALL USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS "Teachers view fee payments for own classes" ON public.fee_payments;
CREATE POLICY "Teachers view fee payments for own classes" ON public.fee_payments
  FOR SELECT USING (public.is_class_teacher(class_id));

-- EXAMS
DROP POLICY IF EXISTS "Teachers manage own exams" ON public.exams;
CREATE POLICY "Teachers manage own exams" ON public.exams
  FOR ALL USING (teacher_id = auth.uid())
  WITH CHECK (teacher_id = auth.uid());

DROP POLICY IF EXISTS "Institute admins view exams in their institute" ON public.exams;
CREATE POLICY "Institute admins view exams in their institute" ON public.exams
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = exams.class_id AND public.is_institute_admin(c.institute_id)
    )
  );

DROP POLICY IF EXISTS "Enrolled students view class exams" ON public.exams;
CREATE POLICY "Enrolled students view class exams" ON public.exams
  FOR SELECT USING (public.is_student_in_class(class_id));

-- EXAM_RESULTS
DROP POLICY IF EXISTS "Students view published own results" ON public.exam_results;
CREATE POLICY "Students view published own results" ON public.exam_results
  FOR SELECT USING (student_id = auth.uid() AND is_published = TRUE);

DROP POLICY IF EXISTS "Teachers manage results for own exams" ON public.exam_results;
CREATE POLICY "Teachers manage results for own exams" ON public.exam_results
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.exams ex
      WHERE ex.id = exam_results.exam_id AND ex.teacher_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.exams ex
      WHERE ex.id = exam_results.exam_id AND ex.teacher_id = auth.uid()
    )
  );

-- HALL_BOOKINGS
DROP POLICY IF EXISTS "Institute admins manage all institute hall bookings" ON public.hall_bookings;
CREATE POLICY "Institute admins manage all institute hall bookings" ON public.hall_bookings
  FOR ALL USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS "Affiliated teachers view hall bookings in their institutes" ON public.hall_bookings;
CREATE POLICY "Affiliated teachers view hall bookings in their institutes" ON public.hall_bookings
  FOR SELECT USING (public.is_institute_teacher(institute_id));

DROP POLICY IF EXISTS "Affiliated teachers can create hall bookings" ON public.hall_bookings;
CREATE POLICY "Affiliated teachers can create hall bookings" ON public.hall_bookings
  FOR INSERT WITH CHECK (
    teacher_id = auth.uid() AND public.is_institute_teacher(institute_id)
  );

DROP POLICY IF EXISTS "Teachers can cancel own hall bookings" ON public.hall_bookings;
CREATE POLICY "Teachers can cancel own hall bookings" ON public.hall_bookings
  FOR UPDATE USING (teacher_id = auth.uid())
  WITH CHECK (teacher_id = auth.uid());

-- NOTICES
DROP POLICY IF EXISTS "Institute admins manage all institute notices" ON public.notices;
CREATE POLICY "Institute admins manage all institute notices" ON public.notices
  FOR ALL USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS "Teachers can send and view notices in affiliated institutes" ON public.notices;
CREATE POLICY "Teachers can send and view notices in affiliated institutes" ON public.notices
  FOR ALL USING (
    sender_id = auth.uid()
    OR (target_audience = 'all' AND public.is_institute_teacher(institute_id))
    OR (class_id IS NOT NULL AND public.is_class_teacher(class_id))
  )
  WITH CHECK (
    sender_id = auth.uid() AND public.is_institute_teacher(institute_id)
  );

DROP POLICY IF EXISTS "Students view notices for their enrolled classes or institute" ON public.notices;
CREATE POLICY "Students view notices for their enrolled classes or institute" ON public.notices
  FOR SELECT USING (
    (target_audience = 'all' AND EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.institute_id = notices.institute_id AND e.student_id = auth.uid()
    ))
    OR (target_audience = 'class_students' AND public.is_student_in_class(class_id))
  );

-- MONTHLY_REPORTS
DROP POLICY IF EXISTS "Institute admins manage own monthly reports" ON public.monthly_reports;
CREATE POLICY "Institute admins manage own monthly reports" ON public.monthly_reports
  FOR ALL USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

-- CLASS_REMINDERS
DROP POLICY IF EXISTS "Students view and mark read own reminders" ON public.class_reminders;
CREATE POLICY "Students view and mark read own reminders" ON public.class_reminders
  FOR ALL USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

-- GOLDEN PORTAL SUPER-ADMIN POLICIES (Full read/write across all tables)
DROP POLICY IF EXISTS "Golden admin full access profiles" ON public.profiles;
CREATE POLICY "Golden admin full access profiles" ON public.profiles FOR ALL USING (public.is_golden_admin()) WITH CHECK (public.is_golden_admin());

DROP POLICY IF EXISTS "Golden admin full access institutes" ON public.institutes;
CREATE POLICY "Golden admin full access institutes" ON public.institutes FOR ALL USING (public.is_golden_admin()) WITH CHECK (public.is_golden_admin());

DROP POLICY IF EXISTS "Golden admin full access classrooms" ON public.classrooms;
CREATE POLICY "Golden admin full access classrooms" ON public.classrooms FOR ALL USING (public.is_golden_admin()) WITH CHECK (public.is_golden_admin());

DROP POLICY IF EXISTS "Golden admin full access institute_teachers" ON public.institute_teachers;
CREATE POLICY "Golden admin full access institute_teachers" ON public.institute_teachers FOR ALL USING (public.is_golden_admin()) WITH CHECK (public.is_golden_admin());

DROP POLICY IF EXISTS "Golden admin full access classes" ON public.classes;
CREATE POLICY "Golden admin full access classes" ON public.classes FOR ALL USING (public.is_golden_admin()) WITH CHECK (public.is_golden_admin());

DROP POLICY IF EXISTS "Golden admin full access students" ON public.students;
CREATE POLICY "Golden admin full access students" ON public.students FOR ALL USING (public.is_golden_admin()) WITH CHECK (public.is_golden_admin());

DROP POLICY IF EXISTS "Golden admin full access enrollments" ON public.enrollments;
CREATE POLICY "Golden admin full access enrollments" ON public.enrollments FOR ALL USING (public.is_golden_admin()) WITH CHECK (public.is_golden_admin());

DROP POLICY IF EXISTS "Golden admin full access attendance" ON public.attendance;
CREATE POLICY "Golden admin full access attendance" ON public.attendance FOR ALL USING (public.is_golden_admin()) WITH CHECK (public.is_golden_admin());

DROP POLICY IF EXISTS "Golden admin full access fee_payments" ON public.fee_payments;
CREATE POLICY "Golden admin full access fee_payments" ON public.fee_payments FOR ALL USING (public.is_golden_admin()) WITH CHECK (public.is_golden_admin());

DROP POLICY IF EXISTS "Golden admin full access exams" ON public.exams;
CREATE POLICY "Golden admin full access exams" ON public.exams FOR ALL USING (public.is_golden_admin()) WITH CHECK (public.is_golden_admin());

DROP POLICY IF EXISTS "Golden admin full access exam_results" ON public.exam_results;
CREATE POLICY "Golden admin full access exam_results" ON public.exam_results FOR ALL USING (public.is_golden_admin()) WITH CHECK (public.is_golden_admin());

-- INSTITUTE_EVENTS
DROP POLICY IF EXISTS "Institute admins manage own institute events" ON public.institute_events;
CREATE POLICY "Institute admins manage own institute events" ON public.institute_events
  FOR ALL USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS "Teachers and students view joined institute events" ON public.institute_events;
CREATE POLICY "Teachers and students view joined institute events" ON public.institute_events
  FOR SELECT USING (
    public.is_institute_teacher(institute_id)
    OR EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.institute_id = institute_events.institute_id AND e.student_id = auth.uid()
    )
  );

-- 8.5. TABLE & SCHEMA GRANTS (RLS still enforces strict row-level isolation)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

-- Reload PostgREST schema cache so new tables are immediately visible via API
NOTIFY pgrst, 'reload schema';

-- 9. PG_CRON AUTOMATION SCHEDULES
-- Note: Enable pg_cron and pg_net in Supabase Dashboard -> Database -> Extensions
-- Replace <SERVICE_ROLE_KEY> before running these schedules:
--
-- SELECT cron.schedule(
--   'aims-monthly-report-generator',
--   '55 23 28-31 * *', -- Runs at 23:55 on days 28-31 (Edge Function checks if tomorrow is 1st of month)
--   $$
--   SELECT net.http_post(
--     url := 'https://tiswloxnhhabmjafoakm.supabase.co/functions/v1/monthly-report-generator',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'Authorization', 'Bearer <SERVICE_ROLE_KEY>'
--     ),
--     body := jsonb_build_object('source', 'pg_cron')
--   );
--   $$
-- );
--
-- SELECT cron.schedule(
--   'aims-class-reminder-cron',
--   '*/15 * * * *', -- Runs every 15 minutes to dispatch 1-hour-before class reminders
--   $$
--   SELECT net.http_post(
--     url := 'https://tiswloxnhhabmjafoakm.supabase.co/functions/v1/class-reminder-cron',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'Authorization', 'Bearer <SERVICE_ROLE_KEY>'
--     ),
--     body := jsonb_build_object('source', 'pg_cron')
--   );
--   $$
-- );
