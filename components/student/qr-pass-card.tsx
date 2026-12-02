"use client";

import React, { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Download, Globe, Printer, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const AIMS_WEBSITE_URL = "https://aimswebstool.vercel.app";

export function QrPassCard({
  fullName,
  email,
  qrToken,
  guardianContact,
}: {
  fullName: string;
  email: string;
  qrToken: string;
  guardianContact: string | null;
}) {
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  function downloadQrPng() {
    const qrCanvas = canvasWrapRef.current?.querySelector("canvas");
    if (!qrCanvas) return;

    const width = 760;
    const height = 1040;
    const out = document.createElement("canvas");
    out.width = width;
    out.height = height;
    const ctx = out.getContext("2d");
    if (!ctx) return;

    // 1. Rich background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, "#090d1f");
    bgGrad.addColorStop(0.55, "#111836");
    bgGrad.addColorStop(1, "#0b1124");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle decorative ambient glows
    const glow1 = ctx.createRadialGradient(120, 120, 10, 120, 120, 320);
    glow1.addColorStop(0, "rgba(139, 92, 246, 0.30)");
    glow1.addColorStop(1, "rgba(139, 92, 246, 0)");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, width, height);

    const glow2 = ctx.createRadialGradient(width - 100, height - 120, 10, width - 100, height - 120, 320);
    glow2.addColorStop(0, "rgba(245, 158, 11, 0.22)");
    glow2.addColorStop(1, "rgba(245, 158, 11, 0)");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, width, height);

    // 2. Outer rounded card frame
    ctx.strokeStyle = "rgba(167, 139, 250, 0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(36, 36, width - 72, height - 72, 32);
    ctx.stroke();

    // 3. Header Accent Bar
    const headerGrad = ctx.createLinearGradient(36, 36, width - 36, 170);
    headerGrad.addColorStop(0, "#6d28d9");
    headerGrad.addColorStop(0.6, "#2563eb");
    headerGrad.addColorStop(1, "#f59e0b");
    ctx.fillStyle = headerGrad;
    ctx.beginPath();
    ctx.roundRect(36, 36, width - 72, 136, [32, 32, 0, 0]);
    ctx.fill();

    // Header Text
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.font = "600 20px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("AIMS • ACADEMIC INSTITUTE MANAGEMENT SYSTEM", width / 2, 86);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 34px Inter, system-ui, sans-serif";
    ctx.fillText("OFFICIAL STUDENT QR PASS", width / 2, 134);

    // 4. Crisp White QR Container
    const qrBoxSize = 430;
    const qrBoxX = (width - qrBoxSize) / 2;
    const qrBoxY = 216;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28);
    ctx.fill();

    // Draw QR code centered inside white box
    const qrPad = 32;
    ctx.drawImage(
      qrCanvas,
      qrBoxX + qrPad,
      qrBoxY + qrPad,
      qrBoxSize - qrPad * 2,
      qrBoxSize - qrPad * 2
    );

    // 5. Student Name under the QR code
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 38px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(fullName, width / 2, 718, width - 120);

    // 6. AIMS ID Pill
    const pillW = 460;
    const pillH = 58;
    const pillX = (width - pillW) / 2;
    const pillY = 746;
    ctx.fillStyle = "rgba(139, 92, 246, 0.22)";
    ctx.strokeStyle = "rgba(167, 139, 250, 0.65)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e0e7ff";
    ctx.font = "700 28px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(qrToken, width / 2, pillY + 39);

    // 7. Email / Subtitle
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 21px Inter, system-ui, sans-serif";
    ctx.fillText(email, width / 2, 850, width - 120);

    // 8. Divider & Website Footer
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(90, 892);
    ctx.lineTo(width - 90, 892);
    ctx.stroke();

    ctx.fillStyle = "#fbbf24";
    ctx.font = "600 22px Inter, system-ui, sans-serif";
    ctx.fillText(AIMS_WEBSITE_URL, width / 2, 942);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 17px Inter, system-ui, sans-serif";
    ctx.fillText(
      "Scan at institute front desk for instant attendance & fee verification",
      width / 2,
      976
    );

    const url = out.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `AIMS-Pass-${qrToken}.png`;
    a.click();
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="no-print text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Personal Student QR Pass
        </h1>
        <p className="mt-1 text-xs text-[#475569]">
          Present this pass at any AIMS-powered institute front desk to mark
          attendance and verify your fee status.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="bg-gradient-to-r from-violet-600 via-blue-600 to-amber-500 px-6 py-4 text-white flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-white/85">
              AIMS Universal Pass
            </p>
            <p className="text-base font-bold">{fullName}</p>
          </div>
          <Badge className="border-white/30 bg-white/20 text-white">
            <ShieldCheck className="h-3 w-3" /> Verified
          </Badge>
        </div>

        <CardContent className="flex flex-col items-center p-6 text-center">
          <div
            ref={canvasWrapRef}
            className="rounded-2xl border-2 border-[#E2E8F0] bg-white p-4 shadow-sm"
          >
            <QRCodeCanvas
              value={qrToken}
              size={240}
              level="H"
              includeMargin={false}
            />
          </div>

          <p className="mt-4 text-base font-bold text-[#0F172A]">{fullName}</p>
          <p className="mt-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 font-mono-num text-xs font-bold tracking-wider text-[#4F46E5]">
            {qrToken}
          </p>
          <p className="mt-2 text-xs text-[#475569]">{email}</p>
          {guardianContact && (
            <p className="mt-0.5 text-[11px] text-slate-400">
              Guardian: {guardianContact}
            </p>
          )}
          <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#4F46E5]">
            <Globe className="h-3 w-3" /> {AIMS_WEBSITE_URL}
          </p>

          <div className="no-print mt-6 flex w-full gap-2">
            <Button onClick={downloadQrPng} className="flex-1">
              <Download className="h-4 w-4" /> Download Pass PNG
            </Button>
            <Button
              variant="outline"
              onClick={() => window.print()}
              className="flex-1"
            >
              <Printer className="h-4 w-4" /> Print Card
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
