"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  CreditCard,
  ImageUp,
  QrCode,
  RotateCcw,
  Search,
  UserCheck,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import {
  formatCurrency,
  formatTime12h,
  getCurrentBillingMonth,
  getDayName,
} from "@/lib/utils";

interface ScannedEnrollment {
  enrollmentId: string;
  classId: string;
  title: string;
  subject: string;
  monthlyFee: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  hallName: string;
  teacherName: string;
  isFreeCard: boolean;
  feeStatus: "paid" | "unpaid" | "free_card";
  receiptNumber?: string;
  attendanceToday?: "present" | "late" | "absent" | null;
}

interface ScannedStudentData {
  studentId: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  guardianContact: string | null;
  qrCodeToken: string;
  enrollments: ScannedEnrollment[];
}

export function QrScannerStation({
  instituteId,
  instituteName,
  adminId,
}: {
  instituteId: string;
  instituteName: string;
  adminId: string;
}) {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameras, setCameras] = useState<{ id: string; label: string }[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [manualToken, setManualToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [student, setStudent] = useState<ScannedStudentData | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear?: () => void } | null>(null);
  const lastScanRef = useRef<{ token: string; at: number }>({ token: "", at: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const billingMonth = getCurrentBillingMonth();
  const todayDate = new Date().toISOString().slice(0, 10);
  const todayDow = new Date().getDay();

  function handleResetScan() {
    setStudent(null);
    setManualToken("");
    setError(null);
    setActionMsg(null);
    lastScanRef.current = { token: "", at: 0 };
  }

  const lookupStudentByToken = useCallback(
    async (token: string, fromCamera = false) => {
      const cleanToken = token.trim().toUpperCase();
      if (!cleanToken) return;

      // Debounce rapid duplicate camera reads within 3 seconds
      const now = Date.now();
      if (
        fromCamera &&
        lastScanRef.current.token === cleanToken &&
        now - lastScanRef.current.at < 3000
      ) {
        return;
      }
      lastScanRef.current = { token: cleanToken, at: now };

      setManualToken(cleanToken);
      setLoading(true);
      setError(null);
      setActionMsg(null);

      try {
        const res = await fetch("/api/institute/qr-lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ instituteId, token: cleanToken }),
        });
        const data = await res.json();
        if (!res.ok) {
          setStudent(null);
          setError(data.error ?? `No student found with QR token "${cleanToken}".`);
        } else {
          setStudent(data.student);
          setActionMsg(`Loaded pass for ${data.student.fullName}`);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to look up QR token.");
      } finally {
        setLoading(false);
      }
    },
    [instituteId]
  );

  useEffect(() => {
    if (!cameraActive) return;

    let cancelled = false;
    async function startCamera() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;

        const deviceList = await Html5Qrcode.getCameras().catch(() => []);
        if (!cancelled && deviceList.length > 0) {
          setCameras(
            deviceList.map((d, i) => ({
              id: d.id,
              label: d.label || `Camera ${i + 1}`,
            }))
          );
        }

        const html5Qr = new Html5Qrcode("aims-qr-reader");
        scannerRef.current = {
          stop: async () => {
            if (html5Qr.isScanning) {
              await html5Qr.stop();
            }
            html5Qr.clear();
          },
        };

        const cameraConfig =
          selectedCameraId ||
          (deviceList.length > 0
            ? deviceList[deviceList.length - 1].id
            : { facingMode: "environment" });

        await html5Qr.start(
          cameraConfig,
          { fps: 10, qrbox: { width: 220, height: 220 }, aspectRatio: 1.0 },
          (decodedText) => {
            lookupStudentByToken(decodedText, true);
          },
          () => {}
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? `Camera error: ${err.message}. You can also upload a QR PNG or enter the token manually.`
            : "Unable to access camera. Use QR image upload or manual token lookup."
        );
        setCameraActive(false);
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      scannerRef.current?.stop().catch(() => {});
      scannerRef.current = null;
    };
  }, [cameraActive, selectedCameraId, lookupStudentByToken]);

  async function handleQrImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setActionMsg(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const tempScanner = new Html5Qrcode("aims-qr-file-temp");
      const decodedText = await tempScanner.scanFile(file, false);
      tempScanner.clear();
      await lookupStudentByToken(decodedText, false);
    } catch {
      setError("Could not detect a valid QR code in that image. Try a clearer image or enter the AIMS token manually.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function markAttendance(classId: string, status: "present" | "late") {
    if (!student) return;
    const supabase = createClient();
    const { error: attErr } = await supabase.from("attendance").upsert(
      {
        student_id: student.studentId,
        class_id: classId,
        institute_id: instituteId,
        date: todayDate,
        check_in_time: new Date().toISOString(),
        marked_by: adminId,
        status,
      },
      { onConflict: "student_id,class_id,date" }
    );

    if (attErr) {
      setError(attErr.message);
      return;
    }

    setActionMsg(`Marked ${status.toUpperCase()} for ${student.fullName}.`);
    setStudent((prev) =>
      prev
        ? {
            ...prev,
            enrollments: prev.enrollments.map((en) =>
              en.classId === classId ? { ...en, attendanceToday: status } : en
            ),
          }
        : null
    );
  }

  async function collectMonthlyFee(enrollment: ScannedEnrollment) {
    if (!student) return;
    const supabase = createClient();
    const receipt = `RCP-${billingMonth.replace("-", "")}-${Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase()}`;

    const { error: feeErr } = await supabase.from("fee_payments").upsert(
      {
        student_id: student.studentId,
        class_id: enrollment.classId,
        institute_id: instituteId,
        billing_month: billingMonth,
        amount: enrollment.monthlyFee,
        status: "paid",
        receipt_number: receipt,
        paid_at: new Date().toISOString(),
      },
      { onConflict: "student_id,class_id,billing_month" }
    );

    if (feeErr) {
      setError(feeErr.message);
      return;
    }

    setActionMsg(`Fee collected for ${enrollment.title}. Receipt: ${receipt}`);
    setStudent((prev) =>
      prev
        ? {
            ...prev,
            enrollments: prev.enrollments.map((en) =>
              en.classId === enrollment.classId
                ? { ...en, feeStatus: "paid", receiptNumber: receipt }
                : en
            ),
          }
        : null
    );
  }

  const nowTime = new Date().toTimeString().slice(0, 8);
  const todaysClasses =
    student?.enrollments.filter((e) => e.dayOfWeek === todayDow) ?? [];
  const activeSlotClass =
    todaysClasses.find(
      (e) => e.startTime <= nowTime && e.endTime >= nowTime
    ) ?? todaysClasses[0] ?? student?.enrollments[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Live QR Attendance & Card Station
          </h1>
          <p className="text-xs text-[#475569]">
            Front-desk scanner for {instituteName} • Billing period:{" "}
            <span className="font-mono-num font-semibold">{billingMonth}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleQrImageUpload}
            className="hidden"
          />
          <Button
            variant="outline"
            onClick={handleResetScan}
            title="Clear current scan and restart"
          >
            <RotateCcw className="h-4 w-4" /> Reset Scan
          </Button>
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImageUp className="h-4 w-4" /> Scan QR Image
          </Button>
          <Button
            variant={cameraActive ? "danger" : "primary"}
            onClick={() => setCameraActive(!cameraActive)}
          >
            {cameraActive ? (
              <>
                <CameraOff className="h-4 w-4" /> Stop Camera
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" /> Start Camera Scanner
              </>
            )}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}
      {actionMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
          {actionMsg}
        </div>
      )}

      <div id="aims-qr-file-temp" className="hidden" />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Scanner & Manual Lookup */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>QR Pass Scanner</CardTitle>
              <CardDescription>
                Scan via camera, upload a QR PNG, or enter AIMS token manually
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {cameras.length > 1 && (
                <Select
                  value={selectedCameraId}
                  onChange={(e) => {
                    setSelectedCameraId(e.target.value);
                    if (cameraActive) {
                      setCameraActive(false);
                      setTimeout(() => setCameraActive(true), 150);
                    }
                  }}
                >
                  {cameras.map((cam) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label}
                    </option>
                  ))}
                </Select>
              )}

              <div className="relative overflow-hidden rounded-lg border border-dashed border-[#E2E8F0] bg-[#F8FAFC] min-h-[260px]">
                {/* Empty container exclusively managed by html5-qrcode */}
                <div id="aims-qr-reader" className="w-full" />
                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-xs text-[#475569]">
                    <QrCode className="mb-2 h-10 w-10 text-slate-300" />
                    <p>
                      Click &ldquo;Start Camera Scanner&rdquo; to activate
                      webcam, or use &ldquo;Scan QR Image&rdquo;.
                    </p>
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  lookupStudentByToken(manualToken, false);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    value={manualToken}
                    onChange={(e) => setManualToken(e.target.value)}
                    placeholder="AIMS-XXXXXXXXXXXX"
                    className="pl-8 font-mono-num text-xs"
                  />
                </div>
                <Button type="submit" variant="outline" disabled={loading}>
                  {loading ? "..." : "Lookup"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleResetScan}
                  title="Reset scanner"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right: Instant Student Check-in Card */}
        <div className="lg:col-span-7">
          {!student ? (
            <Card className="h-full flex items-center justify-center p-12 text-center">
              <div>
                <UserCheck className="mx-auto h-10 w-10 text-slate-300" />
                <h2 className="mt-3 text-sm font-semibold text-[#0F172A]">
                  Awaiting Student QR Scan
                </h2>
                <p className="mt-1 text-xs text-[#475569]">
                  Scanning a student pass displays their profile, active class
                  check-in, fee card status, and full institute timetable.
                </p>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {/* 1. Student Profile */}
              <Card>
                <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-[#4F46E5]">
                      {student.fullName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]">
                        {student.fullName}
                      </h2>
                      <p className="text-xs text-[#475569]">
                        {student.email}
                        {student.guardianContact
                          ? ` • Guardian: ${student.guardianContact}`
                          : ""}
                      </p>
                      <p className="mt-0.5 font-mono-num text-[11px] text-slate-400">
                        {student.qrCodeToken}
                      </p>
                    </div>
                  </div>
                  <Badge variant="indigo">
                    {student.enrollments.length} Enrolled Class(es)
                  </Badge>
                </CardContent>
              </Card>

              {/* 2 & 3. Active Class Check-In + Fee Status */}
              {activeSlotClass ? (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>
                          Active / Priority Class: {activeSlotClass.title}
                        </CardTitle>
                        <CardDescription>
                          {activeSlotClass.subject} •{" "}
                          {activeSlotClass.teacherName} •{" "}
                          {activeSlotClass.hallName} (
                          {getDayName(activeSlotClass.dayOfWeek)}{" "}
                          {formatTime12h(activeSlotClass.startTime)})
                        </CardDescription>
                      </div>
                      {activeSlotClass.feeStatus === "paid" && (
                        <Badge variant="emerald">Fee Paid</Badge>
                      )}
                      {activeSlotClass.feeStatus === "unpaid" && (
                        <Badge variant="rose">Fee Unpaid</Badge>
                      )}
                      {activeSlotClass.feeStatus === "free_card" && (
                        <Badge variant="sky">Free Card</Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          markAttendance(activeSlotClass.classId, "present")
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Present
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          markAttendance(activeSlotClass.classId, "late")
                        }
                      >
                        <Clock className="h-3.5 w-3.5" />
                        Mark Late
                      </Button>
                      {activeSlotClass.attendanceToday && (
                        <Badge variant="emerald">
                          Today: {activeSlotClass.attendanceToday}
                        </Badge>
                      )}
                    </div>

                    {activeSlotClass.feeStatus === "unpaid" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => collectMonthlyFee(activeSlotClass)}
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Collect {formatCurrency(activeSlotClass.monthlyFee)}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-5 text-xs text-[#475569]">
                    This student is not currently enrolled in any classes at{" "}
                    {instituteName}.
                  </CardContent>
                </Card>
              )}

              {/* 4. Complete Student Timetable at this Institute */}
              <Card>
                <CardHeader>
                  <CardTitle>Complete Timetable at {instituteName}</CardTitle>
                  <CardDescription>
                    All classes this student attends here with fee & today&apos;s
                    attendance status
                  </CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-[#E2E8F0]">
                  {student.enrollments.map((en) => (
                    <div
                      key={en.enrollmentId}
                      className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#0F172A]">
                          {en.title}{" "}
                          <span className="text-xs font-normal text-[#475569]">
                            ({en.subject})
                          </span>
                        </p>
                        <p className="text-xs font-medium text-[#4F46E5]">
                          Teacher: {en.teacherName}
                        </p>
                        <p className="text-xs text-[#475569]">
                          {getDayName(en.dayOfWeek)} •{" "}
                          <span className="font-mono-num">
                            {formatTime12h(en.startTime)} –{" "}
                            {formatTime12h(en.endTime)}
                          </span>{" "}
                          • {en.hallName}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {en.feeStatus === "paid" && (
                          <Badge variant="emerald">Paid</Badge>
                        )}
                        {en.feeStatus === "unpaid" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => collectMonthlyFee(en)}
                          >
                            Pay {formatCurrency(en.monthlyFee)}
                          </Button>
                        )}
                        {en.feeStatus === "free_card" && (
                          <Badge variant="sky">Free Card</Badge>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => markAttendance(en.classId, "present")}
                        >
                          {en.attendanceToday ? `✓ ${en.attendanceToday}` : "Check in"}
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
