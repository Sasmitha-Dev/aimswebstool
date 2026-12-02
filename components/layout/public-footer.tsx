import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#E2E8F0] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/aimslogo.jpeg"
                alt="AIMS Logo"
                className="h-7 w-7 shrink-0 rounded-md object-cover border border-[#E2E8F0]"
              />
              <span className="text-sm font-bold text-[#0F172A]">AIMS</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#475569]">
              Academic Institute Management System. Built for tuition centers,
              independent educators, and multi-institute students.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
              Directory
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[#475569]">
              <li><Link href="/institutes" className="hover:text-[#0F172A]">Academic Institutes</Link></li>
              <li><Link href="/courses" className="hover:text-[#0F172A]">All Courses & Seminars</Link></li>
              <li><Link href="/pricing" className="hover:text-[#0F172A]">SaaS Pricing</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
              Portals
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[#475569]">
              <li><Link href="/login" className="hover:text-[#0F172A]">Institute Admin Portal</Link></li>
              <li><Link href="/login" className="hover:text-[#0F172A]">Teacher Workspace</Link></li>
              <li><Link href="/login" className="hover:text-[#0F172A]">Student QR Portal</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[#475569]">
              <li>Live QR Front-Desk Station</li>
              <li>Hall Conflict Prevention</li>
              <li>Automated Monthly Reports</li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-[#E2E8F0] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#475569]">
          <p>© {new Date().getFullYear()} AIMS Platform. All rights reserved.</p>
          <p className="font-mono-num">Multi-Tenant RLS • Supabase PostgreSQL</p>
        </div>
      </div>
    </footer>
  );
}
