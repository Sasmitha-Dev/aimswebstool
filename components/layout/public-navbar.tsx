import Link from "next/link";
import { ThemeToggle } from "@/components/theme-provider";

export function PublicNavbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/aimslogo.jpeg"
            alt="AIMS Logo"
            className="h-8 w-8 shrink-0 rounded-lg object-cover border border-[#E2E8F0]"
          />
          <span className="text-base font-bold tracking-tight text-[#0F172A]">
            AIMS
          </span>
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-medium text-[#475569] md:flex">
          <Link href="/institutes" className="hover:text-[#0F172A] transition-colors">
            Institutes
          </Link>
          <Link href="/courses" className="hover:text-[#0F172A] transition-colors">
            Courses & Classes
          </Link>
          <Link href="/pricing" className="hover:text-[#0F172A] transition-colors">
            Pricing
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          <Link
            href="/login"
            className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] transition-colors"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white hover:bg-[#4338CA] transition-colors"
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
