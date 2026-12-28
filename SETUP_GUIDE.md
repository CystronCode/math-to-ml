# MathToML — Complete Beginner's Setup Guide (Supabase + Vercel)

This guide walks you through setting up your **Supabase** database/authentication and deploying your **Next.js** app to **Vercel** from scratch. No prior experience with either platform is required.

---

## Before You Start: What You Need

Create free accounts on these platforms if you don't have them already:
1. **GitHub** ([github.com](https://github.com)) — to store your code so Vercel can deploy it.
2. **Supabase** ([supabase.com](https://supabase.com)) — for your database and user login/cloud sync.
3. **Vercel** ([vercel.com](https://vercel.com)) — to host your website live on the internet.
4. **Groq** ([console.groq.com](https://console.groq.com)) — *(Optional, for the AI Tutor & Bridge Cards)* to get a free `GROQ_API_KEY`.

---

## Part 1: Set Up Supabase (Database & Auth)

### 1. Create a New Supabase Project
1. Log in to [supabase.com](https://supabase.com) and click **New Project**.
2. Choose your **Organization** (the default one is fine).
3. Fill in:
   - **Name**: e.g., `mathtoml`
   - **Database Password**: Click **Generate a password** (save it somewhere safe, though you won't need it for Vercel).
   - **Region**: Pick the region closest to you/your users.
4. Click **Create new project** and wait 1–2 minutes for it to finish setting up.

### 2. Create the Database Tables (`supabase/schema.sql`)
Your project already has the exact database setup script in `supabase/schema.sql`. You just need to run it:
1. In your Supabase dashboard, look at the left sidebar and click **SQL Editor**.
2. Click **New query**.
3. Open `supabase/schema.sql` from your project folder, copy **everything** inside it, and paste it into the Supabase SQL Editor.
4. Click **Run** (bottom right, or press `Ctrl+Enter` / `Cmd+Enter`).
5. You should see a **Success** message. Your database tables are now ready!

### 3. Get Your Supabase API Keys
1. In the left sidebar, click **Project Settings** (the gear icon at the bottom).
2. Click **API** (or **Data API** / **API Keys**).
3. Copy and save these two values somewhere (like a temporary notepad):
   - **Project URL** → this is your `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public** key (or **Publishable** key) → this is your `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

> **Note:** Never share your `service_role` / secret key. You only need the `anon` / publishable key.

---

## Part 2: Push Your Code to GitHub

Vercel deploys directly from GitHub. If your code is already on GitHub, skip to **Part 3**.

1. Go to [github.com/new](https://github.com/new) and create a new repository (e.g., `MathToML`). Do **not** initialize it with a README.
2. Open your terminal in your `MathToML` project folder and run:
   ```bash
   git add .
   git commit -m "Ready for deployment"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/MathToML.git
   git push -u origin main
   ```
   *(Replace `YOUR_USERNAME` with your actual GitHub username.)*

---

## Part 3: Deploy to Vercel

### 1. Import Your Project
1. Log in to [vercel.com](https://vercel.com) (signing in with GitHub is easiest).
2. Click **Add New...** → **Project**.
3. Find your `MathToML` repository and click **Import**.

### 2. Add Environment Variables
Before clicking **Deploy**, expand the **Environment Variables** section and add the following variables (from `.env.example`):

| Variable Name | Value | Required? |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase Project URL | Yes (for Auth/Cloud Sync) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Your Supabase `anon`/publishable key | Yes (for Auth/Cloud Sync) |
| `NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH` | `false` (or `true` if you set up Google login) | Optional |
| `GROQ_API_KEY` | Your Groq API key from `console.groq.com` | Yes (for AI Tutor) |
| `GROQ_MODEL` | Leave blank (uses default `openai/gpt-oss-120b`) | Optional |
| `NEXT_PUBLIC_SITE_URL` | `https://your-project.vercel.app` *(update after deploy)* | Recommended |

4. Click **Deploy** and wait 1–3 minutes for Vercel to build and launch your app.

---

## Part 4: Connect Vercel URL Back to Supabase (Important!)

Once Vercel finishes deploying, it will give you a live URL like `https://math-to-ml-xxxx.vercel.app`.

### 1. Update `NEXT_PUBLIC_SITE_URL` in Vercel
1. In your Vercel project dashboard, go to **Settings** → **Environment Variables**.
2. Edit `NEXT_PUBLIC_SITE_URL` and set it to your exact Vercel URL (e.g., `https://math-to-ml-xxxx.vercel.app`, with **no** trailing slash).
3. Go to **Deployments**, click the `...` menu on your latest deployment, and click **Redeploy** so the new URL takes effect.

### 2. Configure Supabase Redirect URLs
This tells Supabase it is safe to redirect users back to your live Vercel site after they log in:
1. Go back to your **Supabase Dashboard** → **Authentication** → **URL Configuration**.
2. Set **Site URL** to your Vercel URL: `https://math-to-ml-xxxx.vercel.app`
3. Under **Redirect URLs**, click **Add URL** and add:
   - `https://math-to-ml-xxxx.vercel.app/**`
   - `http://localhost:3000/**` *(keeps local development working too)*
4. Click **Save**.

---

## Part 5: Verify Everything Works

1. Open your live Vercel URL (`https://math-to-ml-xxxx.vercel.app`).
2. Try signing up / logging in to confirm Supabase Auth works.
3. Try using the AI Tutor to confirm `GROQ_API_KEY` is working.

---

## Troubleshooting Common Issues

- **Login redirects to `localhost:3000`:** You forgot to update **Site URL** and **Redirect URLs** in Supabase **Authentication → URL Configuration**.
- **AI Tutor says API key missing or fails:** Double-check `GROQ_API_KEY` in Vercel **Settings → Environment Variables**, then **Redeploy**.
- **Database errors on login/progress save:** Make sure you ran the entire `supabase/schema.sql` file in the Supabase **SQL Editor**.
