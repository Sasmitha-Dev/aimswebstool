import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://aims-platform.vercel.app"
  ),
  title: {
    default: "AIMS — Academic Institute Management System",
    template: "%s | AIMS",
  },
  description:
    "Multi-tenant SaaS platform connecting Academic Institutes, Teachers, and Students with live QR attendance, automated billing, hall booking, and unified timetables.",
  keywords: [
    "Academic Institute Management System",
    "Tuition Class Management",
    "QR Attendance Software",
    "Student Fee Management",
    "Multi-Tenant Education SaaS",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "AIMS",
    title: "AIMS — Academic Institute Management System",
    description:
      "Connect Academic Institutes, Teachers, and Students with live QR attendance, fee receipts, hall conflict prevention, and automated monthly reports.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AIMS — Academic Institute Management System",
    description:
      "Multi-tenant tuition & academy operations platform with live QR check-ins and automated financial reporting.",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/aimslogo.jpeg",
    shortcut: "/aimslogo.jpeg",
    apple: "/aimslogo.jpeg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body
        className="min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased"
        suppressHydrationWarning
      >
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
