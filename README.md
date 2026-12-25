# Math → AI — Standalone Student Portal

Interactive Sem 1–7 mathematics-to-machine-learning student portal built with Next.js 16, React 19, TypeScript, Tailwind CSS v4, KaTeX, React Flow, Three.js, Groq AI, and optional Supabase Auth/Postgres sync.

> **Archival Note:** The previous dual-portal layout (including `faculty-portal/`) is preserved in Git tag `archive/dual-portal-v1`.

## Core Capabilities

- **Sem 1–7 Prerequisite Map & Guided Pathway (`/map`):** 28 college-agnostic Math-to-ML concepts across 5 foundational domains, switchable between **By Sem 1–7 Progression** and **By Math Pillar** layouts, with upstream **Math Roots** and downstream **ML Uses** lineage highlighting.
- **Interactive Concept Workspace (`/concept/[id]`):**
  - Clear **What it is / Where ML uses it / Why it matters / Behind the Code** breakdowns with explicit semantic line-mapped Equation-to-NumPy X-Rays.
  - Multi-parameter **2D** and lazy-loaded **3D** simulations with named presets, primary plain-English sliders, expandable **All Parameters**, Reset, live formula readouts, keyboard controls, and `aria-live` state summaries.
  - Optional non-blocking Readiness Check, concept-specific guided practice with 3-step hints, personal study notes with KaTeX preview, and clickable downstream ML links.
- **Workspace Agentic Tutor Drawer & Outside-Syllabus Bridge Cards (`/api/explain`):** Multi-turn tutor with an editable **Learner Style Memory** profile, explicit **Apply / Undo** action cards (apply simulation presets, flag weak prerequisites, jump to prerequisites, open outside-syllabus Bridge Cards), structured telemetry, and a deterministic offline fallback when AI is unavailable.
- **Global `Cmd/Ctrl+K` Command Palette:** Instant jump across all 28 concepts, saved outside-syllabus Bridge Cards, typo suggestions, quick actions, and Light/Dark/System OKLCH theme switching.
- **Progress & Weak-Root Tracker (`/my-semester`):** Segmented mastery progress across Years 1–4 (Sem 1–7), weak prerequisite remediation queue, mistake log, personal notes, and saved outside-syllabus Bridge Cards.

## Run Locally

```powershell
npm install
Copy-Item .env.example .env.local
# Optional: set GROQ_API_KEY and Supabase env vars inside .env.local
npm run dev
```

Open `http://localhost:3000`. Without Supabase variables, the app runs directly in Local Guest Mode (saving progress, notes, tutor memory, and Bridge Cards in the browser).

## Deploy on Vercel

1. Import this repository in Vercel with **Root Directory** left at repository root (`.`).
2. Add environment variables in Vercel Project Settings:
   - `GROQ_API_KEY` (server-only)
   - Optional Supabase vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) — see [db_instruction.md](db_instruction.md).
3. Deploy.

## Verification

```powershell
npm run typecheck
npx eslint src
npm test
npm run build
```
