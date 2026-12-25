# Supabase Database & Auth Setup

Supabase is **optional**. When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are omitted, the portal runs in Local Guest Mode using browser storage.

## 1. Run the Canonical Schema

Open your Supabase project's **SQL Editor** and run the full contents of [`supabase/schema.sql`](supabase/schema.sql).

The schema is **idempotent** (safe to re-run) and creates Row-Level-Security-protected tables:
- `public.profiles` — display name, academic year/semester (`1–7`), explanation mode, learner persona, symbol comfort, `last_concept_id`, `setup_done`, and bounded `learner_memory` (`jsonb`)
- `public.concept_progress` — per-concept mastery status (`refresh`, `getting_clear`, `solid`)
- `public.weak_prerequisites` — flagged prerequisite math roots
- `public.concept_notes` — personal concept study notes
- `public.learner_mistakes` — recorded and resolved mistake recollection entries
- `public.caliber_attempts` — readiness check snapshots per concept
- `public.ai_rate_limits` — atomic Postgres sliding-window rate-limit counter for `/api/explain`

## 2. Configure Auth Redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration**, add:
- Local dev: `http://localhost:3000/auth/callback`
- Production: `https://<your-domain>/auth/callback`

## 3. Environment Variables

Set these in `.env.local` (local) or Vercel Project Settings (production, with **Root Directory = `.`**):

```env
GROQ_API_KEY=<your-groq-key>
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH=false
NEXT_PUBLIC_SITE_URL=https://<your-domain>
```
