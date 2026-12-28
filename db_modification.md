# Database Setup & Modification Guide (`supabase/schema.sql`)

This guide walks through setting up or upgrading the **Math → AI** Supabase Postgres database from scratch (or on top of an existing deployment).

---

## 1. Environment Variables

Create `.env.local` in the project root (copy from `.env.example`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-or-publishable-key>
# Optional: enables live AI tutor, dynamic workspaces & adaptive quizzes
GROQ_API_KEY=<your-groq-api-key>
```

> If Supabase keys are omitted, the app runs automatically in **Guest Mode** (progress, notes, study tutor history, and spaced-repetition dates are stored in `localStorage`).

---

## 2. Apply the Schema (Idempotent)

1. Open your **Supabase Dashboard → SQL Editor → New query**.
2. Paste the entire contents of [`supabase/schema.sql`](./supabase/schema.sql).
3. Click **Run**.

The script is **idempotent** (`create table if not exists`, `add column if not exists`, `drop policy if exists`), so it is safe to run on a fresh project or re-run when pulling updates.

### Tables Created / Updated

| Table | Purpose | RLS Policy |
| :--- | :--- | :--- |
| `public.profiles` | User profile, stage, goal, `learner_memory`, **`curated_track`** (active customized playlist JSONB), and **`role`** (`'student'` \| `'admin'`) | Users read/update only their own row |
| `public.concept_progress` | Mastery tags (`refresh`, `getting_clear`, `solid`) | Strictly per `auth.uid()` |
| `public.weak_prerequisites` | Flagged math roots queued for revision | Strictly per `auth.uid()` |
| `public.concept_notes` | Personal study notes (up to 5,000 chars) | Strictly per `auth.uid()` |
| `public.learner_mistakes` | Recollection log from missed checks | Strictly per `auth.uid()` |
| `public.caliber_attempts` | Readiness Check attempt scores | Strictly per `auth.uid()` |
| `public.concepts` | Seeded, **admin-authored**, and **AI-generated** lessons (`draft` / `published`) | Public reads `published`; creators read own `draft`; **admins** have full CRUD |
| `public.review_schedule` | SM-2 spaced-repetition state (`ease_factor`, `interval_days`, `due_at`) | Strictly per `auth.uid()` |
| `public.quiz_attempts` | Dynamic 3-tier quiz scores (`intuition`, `derivation`, `code_debug`, `mixed`) | Strictly per `auth.uid()` |

---

## 3. Promote Your First Admin User

There is **no faculty role** in this app—authoring at `/admin` is strictly limited to users with `profiles.role = 'admin'`.

1. Sign up / sign in once through the app so your `public.profiles` row is created.
2. In **Supabase Dashboard → Authentication → Users**, copy your User UUID.
3. Run this in the SQL Editor:

```sql
update public.profiles
set role = 'admin'
where id = '<your-user-uuid>';
```

4. Visit `/admin` in the app. You can now create new concept drafts, review AI-generated `/topic/[slug]` drafts, and publish/unpublish them.

---

## 4. Quick Verification Queries

Run these in the SQL Editor to confirm everything is configured properly:

```sql
-- 1. Confirm tables exist
select tablename
from pg_tables
where schemaname = 'public'
order by tablename;

-- 2. Confirm RLS is enabled on all tables
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;

-- 3. Confirm your admin user
select id, display_name, role
from public.profiles
where role = 'admin';
```

---

## 5. Auth Redirect URLs (For Email Reset & OAuth)

In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `http://localhost:3000` (or your production URL)
- **Redirect URLs:**
  - `http://localhost:3000/auth/callback`
  - `https://<your-domain>/auth/callback`

---

## 6. Quick Cloud Sync Patch (Fix `"Could not flag prerequisite in cloud storage."`)

If you already deployed an older schema and saw `"Could not flag prerequisite in cloud storage."`, PostgREST `.upsert()` hit PostgreSQL RLS because `weak_prerequisites` lacked an `UPDATE` policy. You can either re-run all of [`supabase/schema.sql`](./supabase/schema.sql) or paste this targeted idempotent patch in **Supabase Dashboard → SQL Editor**:

```sql
drop policy if exists "Users can update own weak prerequisites" on public.weak_prerequisites;
create policy "Users can update own weak prerequisites"
  on public.weak_prerequisites for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own mistakes" on public.learner_mistakes;
create policy "Users can update own mistakes"
  on public.learner_mistakes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Admins and draft owners can update concepts" on public.concepts;
create policy "Admins and draft owners can update concepts"
  on public.concepts for update
  to authenticated
  using (
    public.is_admin((select auth.uid()))
    or (source = 'ai_generated' and status = 'draft' and (select auth.uid()) = created_by)
  )
  with check (
    public.is_admin((select auth.uid()))
    or (source = 'ai_generated' and status = 'draft' and (select auth.uid()) = created_by)
  );
```
