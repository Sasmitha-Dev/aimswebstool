# AIMS — Academic Institute Management System

Multi-tenant SaaS platform connecting **Academic Institutes**, **Teachers**, and **Students** with live front-desk QR check-ins, conflict-free classroom booking, digital fee receipts, and automated end-of-month reporting.

## Tech Stack
- **Frontend & SSR:** Next.js 16 (App Router), TypeScript, Tailwind CSS, Radix UI, Lucide Icons
- **Backend & Database:** Supabase (PostgreSQL, Auth, Row Level Security, Edge Functions, `pg_cron`)
- **QR Engine:** `qrcode.react` (Student QR Pass) & `html5-qrcode` (Front-Desk Camera Scanner)
- **Validation:** Zod

## Deployment (Important: Do Not Use GitHub Pages)
GitHub Pages only hosts static HTML/CSS/JS files and cannot execute Next.js Server Components, `middleware.ts`, or `/api/*` route handlers (which is why GitHub Pages renders this `README.md` instead of the app).

### Deploy to Vercel (Recommended)
1. Go to [vercel.com/new](https://vercel.com/new) and import `Sasmitha-Dev/aimswebstool`.
2. Add the environment variables from `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
3. Click **Deploy**.

## Local Development
```bash
npm install
npm run dev
```

Run `supabase/schema.sql` in your Supabase SQL Editor to initialize tables, RLS policies, triggers, and `pg_cron` schedules.
