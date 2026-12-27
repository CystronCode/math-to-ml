# Math → AI Student Portal — Integration & Setup Guide

This guide covers setting up **Math → AI** locally, configuring optional AI & Supabase cloud sync, verifying the build, and deploying or integrating it into an existing environment.

---

## 1. Prerequisites

- **Node.js** 20+ and **npm** 10+
- **Git**

---

## 2. Local Setup

```bash
git clone https://github.com/prajwal832497/math-to-ml.git
cd math-to-ml
npm install
```

Copy the example environment file:

```bash
cp .env.example .env.local
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.  
Without any API keys or database configured, the app runs in **zero-setup local guest mode** (all 28 Sem 1–7 concepts, 2D/3D simulations, adaptive understanding, study notes, and offline tutor helpers work out of the box using `localStorage`).

---

## 3. Environment Variables (`.env.local`)

| Variable | Required | Description |
| :--- | :--- | :--- |
| `GROQ_API_KEY` | Optional | Server-only Groq API key for the Agentic AI Tutor, dynamic topic generation, and outside-syllabus Bridge Cards. |
| `GEMINI_API_KEY` | Optional | Alternative AI provider key (Google AI Studio `AIza...` or Vertex Express `AQ...`) if not using Groq. |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Supabase project URL for authentication and cloud progress sync. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Optional | Supabase anon/publishable key. |
| `NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH` | Optional | Set to `true` to enable Google OAuth login on `/login`. |
| `NEXT_PUBLIC_SITE_URL` | Optional | Base URL of your deployment (defaults to `http://localhost:3000`). |
| `NEXT_PUBLIC_CONTACT_URL` | Optional | Optional support/feedback link shown in the UI. |

---

## 4. Supabase Cloud Sync Setup (Optional)

If you want user accounts and cross-device cloud sync:

1. Create a project in [Supabase](https://supabase.com/).
2. Open the **SQL Editor** in your Supabase dashboard and run `supabase/schema.sql`.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to `.env.local`.
4. (Optional) Enable Google OAuth in **Authentication → Providers → Google**, add `http://localhost:3000/auth/callback` (and your production callback URL) to **Redirect URLs**, and set `NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH=true`.

---

## 5. Verification Commands

Run these before deploying or merging:

```bash
npm run typecheck   # TypeScript check (tsc --noEmit)
npm test            # Vitest unit & KaTeX verification suite
npm run lint        # ESLint check
npm run build       # Production Next.js build
```

---

## 6. Deployment & Integration

### Option A: Deploy Standalone on Vercel
1. Import `https://github.com/prajwal832497/math-to-ml` in Vercel.
2. Add your environment variables from Section 3 in **Project Settings → Environment Variables**.
3. Deploy (`npm run build` is used automatically).

### Option B: Integrate Into an Existing Portal
- **Iframe / Sub-app:** Host Math → AI on a subdomain (e.g. `math.yourdomain.com`) and link or embed `/map` or `/concept/<id>` directly.
- **Direct Deep-Linking:** Link students straight to any concept studio via `/concept/<concept-id>` (e.g. `/concept/grad-descent`, `/concept/self-attention`, `/concept/shapley-xai`) or any outside-syllabus topic via `/topic/<slug>`.
