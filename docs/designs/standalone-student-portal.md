# Standalone College-Agnostic Math-to-ML Student Portal

* **Author:** Jairaj S
* **Date:** 2026-12-25
* **Status:** RFC (Published for Team Feedback)

## Reviewer Status

| Reviewer | Lens | Status |
| :--- | :--- | :--- |
| `egm-design` | Hostile Design Critic (Architecture, Quota, Security) | completed |
| `egm-codebase-details` | Codebase Technical Auditor & SRE Observability | completed |
| `egm-zoom-out` | Skeptical Architect (Contrarian / YAGNI) | completed |
| `egm-comprehension` | Naive Reader & Student UX Ergonomics | completed |
| `egm-implementation-readiness` | Pragmatic Tech Lead (Contracts, Migration, Testing) | completed |
| `egm-structural` | Structural Layout & Information Architecture | completed |
| `egm-inventive-catalyst` | Inventive Catalyst (TRIZ Contradictions) | completed |

---

## Overview

This effort consolidates the `math-to-ml` repository into a single, standalone, college-agnostic student learning portal hosted at the repository root. The portal teaches students **where** engineering mathematics is used in machine learning, **why** each mathematical idea is required, and **what happens behind high-level ML library code** (such as `loss.backward()` or `PCA().fit_transform()`).

The workspace preserves the existing Supabase Auth plus local guest preview login flow while archiving `faculty-portal/` and faculty-facing docs via an annotated Git tag and removing them from the active working tree. It expands and deepens the curated curriculum to **28 college-agnostic concepts across Sem 1–7** (grounded in the standard 4-year AI & ML degree progression while stripping all RVCE branding, USNs, and institutional course codes), adds **Lightweight AI Math-to-ML Bridge Cards** for arbitrary outside-syllabus math queries, upgrades the AI helper into a bounded multi-turn tutor drawer with visible learner-style memory and Apply/Undo action cards, replaces single-slider hardcoded demos with mathematically accurate multi-parameter 2D and targeted lazy-loaded 3D simulations, enforces strict SSR-safe KaTeX rendering across all text and AI surfaces, and completes a dark-mode, `Cmd/Ctrl+K`, and WCAG AA accessibility pass.

---

## Analysis

Seven independent Goldfish reviews against the actual codebase (`student-portal/` and `faculty-portal/`) surfaced major baseline defects in the current repository alongside architectural tensions resolved through TRIZ transforms and author decisions.

### 1. Critical Baseline Defects Found in Current Code
Before adding features, five baseline defects must be fixed:
* **Two incompatible Supabase schemas:** `PortalProvider.tsx` queries `student-portal/supabase/schema.sql` (`profiles.semester smallint`, `profiles.explanation_mode`, `concept_progress`, `weak_prerequisites`, `concept_notes`), while `student-portal/supabase/migrations/001_initial_schema.sql`—which root `db_instruction.md` instructs operators to run—defines incompatible tables (`assessment_attempts`, `learning_progress`, `daily_quests`, `profiles.semester text`). Running the documented setup breaks all cloud queries.
* **Empty Sem 7–8 gap and RVCE leakage:** `student-portal/src/data/concepts.ts` currently holds 24 concepts across Sem 1–6 only (0 in Sem 7–8), so selecting 4th Year renders an empty `0 / 0 (0%)` checklist in `MySemesterView.tsx` and falls back to Sem 1 on `/map`. RVCE course codes (`MA231TE`, `AI244AI`, `AI253IA`, `AI255TBC`, `AI363IA`, `AI365TDD`) still appear in `concepts.ts`, HTML `<title>` tags (`concept/[id]/page.tsx`), login preview cards (`AuthSplitScreen.tsx`), docs, and E2E tests (`e2e/portal.spec.ts` still targets deleted routes and RVCE USN `1RV23AI001`).
* **Auth flow bugs and shared-device leakage:** `ConceptMapView.tsx` redirects unauthenticated users when Supabase is configured, but `/concept/[id]`, `/my-semester`, and `/api/explain` do not. First-time Google OAuth onboarding (`AuthSplitScreen.tsx`) stalls because `flowStep` initializes before `user` hydrates, `/reset-password` lacks a "Set New Password" step, and `PortalProvider.tsx` reads `mistakes` and `caliberAttempts` from shared `localStorage` even for signed-in users without clearing on sign-out.
* **Mathematical and GPU defects in existing visualizers:** `ThreeMathVisualizer.tsx` plots $L(w_1, w_2) = 0.22 w_1^2 + 0.45 w_2^2$ (true divergence threshold $\eta > 2/0.90 = 2.22$) but falsely labels $\eta > 0.95$ as "Diverging" in red; its PCA variance readout uses a synthetic linear formula instead of true projected variance; and its `useEffect` destroys and recreates `THREE.WebGLRenderer`, geometries, materials, and `CanvasTexture` sprites on every slider drag without disposing GPU resources, leaking memory and risking WebGL context exhaustion. Several concepts also map to unrelated visualizers (`matrices` shows PCA, `bayes` shows Cat/Dog Softmax bars, `cnn` shows vanishing-gradient bars, `vae-diffusion` shows a 1D parabola).
* **Fake math-to-code highlighting and boilerplate practice:** `EquationCodeXRay.tsx` splits code lines into equal thirds by index rather than matching actual implementation lines, `BridgeWorkspace.tsx` ignores concept-specific `practice.prompt` and shows one identical boilerplate question everywhere, `getQuizForConcept()` pads missing questions with joke-like distractors (`PV = nRT`, `a² + b² = c²`), and `Navbar.tsx` exposes an internal developer modal (`UX Flow Spec`) and raw environment variable names (`GROQ_API_KEY`).

### 2. Core Engineering Contradictions & Inventive Resolutions (TRIZ)

1. **Multi-Parameter Simulation Depth vs. Beginner Simplicity and 60 FPS Stability**
   * *Contradiction:* Exposing all meaningful math parameters (learning rate, curvature, starting point, momentum, variance, magnitude, temperature) helps students probe real ML edge cases, yet dumping 5–6 raw sliders on beginners creates cognitive overload and triggers WebGL context teardown on every drag.
   * *Resolution (Segmentation + Preliminary Action + Extraction):* Stage every simulation into two layers: 2–3 named one-click scenario presets plus 1–2 primary plain-English sliders visible by default, paired with an expandable **All Parameters** drawer and a **Reset** button. Decouple pure math simulation engines (unit-testable in Vitest) from rendering; keep 3D strictly for genuinely 3D scenes (3D Loss Surface, 3D PCA/Eigen, 3D Vectors), lazy-loaded via `next/dynamic({ ssr: false })`, initializing `WebGLRenderer` once per mount, updating vertices/transforms in place on demand, and explicitly disposing all GPU resources on unmount.
   * *Secondary trade-offs:* Authoring meaningful presets, axis labels, and live formula readouts across all 28 concepts adds upfront verification work; persistent WebGL scenes require careful draw-range and disposal discipline.
   * *Ideal Final Result:* Beginners grasp geometry with one preset click while advanced learners (or tutor action cards) explore every parameter smoothly with labeled axes, accurate readouts, and zero GPU leaks.

2. **Arbitrary Outside-Syllabus Math Topics vs. Groq Token Cost, Visual Honesty, and Schema Simplicity**
   * *Contradiction:* Full AI-generated workspaces with custom visual templates burn 2,500–4,500 tokens per topic, risk misleading forced charts or unsafe code execution, and require a new `custom_topics` database migration.
   * *Resolution (Segmentation + Simplification):* Keep the 28-concept Sem 1–7 curriculum immutable on `/concept/[id]`. For zero-match queries in `Cmd/Ctrl+K`, Map search, or the Tutor drawer, generate a **Lightweight AI Math-to-ML Bridge Card** (~500–800 tokens: plain-English intuition, Where/Why in ML, KaTeX equation, short NumPy snippet, and clickable links to 2–3 related core syllabus concepts). Save bookmarked cards locally (LRU-capped) with zero new Supabase table and zero synthetic visual templates.
   * *Secondary trade-offs:* Outside-syllabus topics do not get interactive 2D/3D simulations, practice quizzes, or cross-device cloud sync in this phase.
   * *Ideal Final Result:* Students can ask about any outside-syllabus math topic and receive a fast, KaTeX-typeset Math-to-ML explanation grounded back into the core graph at a fraction of the token and maintenance cost.

3. **Agentic Style-Remembering Tutor vs. Groq Quota Limits, Security, and Offline Reliability**
   * *Contradiction:* Multi-turn history, persistent learner memory, and client actions can burn Groq's free tier (~12K TPM / 100K TPD), open prompt-injection or proxy-abuse vectors, create ghost database IDs, and fail when `GROQ_API_KEY` is missing or offline.
   * *Resolution (Inversion + Propose-Then-Confirm + Beforehand Cushioning):* Refactor `BridgeWorkspace.tsx` into modular sub-panels coordinated by a `useWorkspaceController` reducer and mount the multi-turn tutor inside a workspace-level collapsible right-hand drawer (bottom sheet on mobile) so simulation changes are visible side-by-side. Keep `/api/explain` single-call per turn (SSE streamed) with a bounded structured **Learner Style Profile** (<= 250 tokens, strict enum + capped fields, editable/clearable by the student) plus a sliding window of the last 6 turns and active simulation parameters. Read signed-in memory server-side from Supabase; enforce strict payload caps for guests and replace the process-local `Map` rate limiter with distributed rate limiting. Validate every proposed client action (`set_sim_params`, `apply_preset`, `flag_weak_root`, `jump_to_prereq`, `open_bridge_card`) server-side with Zod allowlists and render them as explicit **Apply / Undo** cards—never silent mutations. When offline or unconfigured, degrade to a deterministic local study helper built from concept hints, symbol glossaries, and simulation presets.
   * *Secondary trade-offs:* Very long (>6 turn) threads drop older raw turns into a short summary; distributed rate limiting requires an atomic store (Postgres counter or Redis) when deployed publicly.
   * *Ideal Final Result:* Students get a transparent, style-aware tutor side-by-side with live simulations while token costs stay bounded, state changes stay user-approved, and offline study keeps working.

4. **Strict KaTeX Rendering Everywhere vs. Unpredictable LLM LaTeX and Legacy Unicode Copy**
   * *Contradiction:* Raw Unicode strings leak across cards, quizzes, hints, and AI answers while `KaTeXFormula.tsx` renders client-side in `useEffect` with `throwOnError: false` (causing empty hydration flash and silent raw-TeX leaks).
   * *Resolution (Preliminary Action + Intermediary):* Consolidate on a single SSR-safe `<MathRichText>` renderer (`katex.renderToString` via `useMemo`, hard-locked to `{ trust: false, maxSize: 10, maxExpand: 100 }`, removing raw-TeX `aria-label` so screen readers read KaTeX MathML). Tokenize code blocks first, normalize `$...$`, `$$...$$`, `\(...\)`, and `\[...\]`, leave unclosed streaming tokens as plain monospace until complete, and isolate per-expression parse failures into a clean inline fallback chip. Retire duplicate Unicode formula fields in `concepts.ts` and enforce a Vitest CI gate compiling every static math string with `throwOnError: true, strict: 'error'`.
   * *Secondary trade-offs:* Requires one-time migration of raw Unicode strings in `concepts.ts` to LaTeX and delimiter edge-case unit tests.
   * *Ideal Final Result:* Zero broken equations in static content (verified in CI) and zero red error text or crashes during live AI responses.

5. **Dark Mode, WCAG AA Accessibility & Asset Reuse Before Archival**
   * *Resolution (Extraction + Reuse):* Before creating the archive tag and removing `faculty-portal/`, extract its verified assets: OKLCH stepped light/dark tokens + anti-FOUC `THEME_INIT_SCRIPT` (`faculty-portal/src/app/layout.tsx`, `globals.css`), `cmdk` Command Palette + Levenshtein typo suggestions, SSR-safe `useSyncExternalStore` offline detector, synchronous `MathText`, keyboard-accessible confirm pattern, and clipboard fallback. Wire a `useVizTheme()` hook to feed resolved semantic CSS tokens into Canvas 2D, Three.js, and React Flow. Replace pointer-only `HoldToUnderstandButton` with a keyboard-accessible confirm button + Undo toast, add modal focus traps and ARIA tablist semantics, add keyboard orbit/zoom/reset controls and `aria-live="polite"` readouts to simulations, collapse double-sticky mobile headers on `dvh` viewports, and wrap motion in `<MotionConfig reducedMotion="user">`.

6. **Root Promotion, Clean Git-Tag Archival & SRE Observability**
   * *Resolution:* Tag current `HEAD` (`archive/dual-portal-v1`), remove `faculty-portal/` and obsolete faculty docs from the working tree, promote `student-portal/` to repository root as an isolated mechanical migration step, merge `.gitignore`, update `.github/workflows/ci.yml` (adding `tsc --noEmit`, strict KaTeX test, zero-RVCE-leak check, and updated Playwright smoke tests), and document clearing Vercel's Root Directory setting to `.`. On API routes, attach `x-request-id` correlation headers and structured JSON turn telemetry (latency, model, tokens, action validation pass/fail, rate-limit/fallback status) while logging `error.digest` in `error.tsx`.

---

## Goals vs. Non-Goals

* **In-Scope Goals:**
  * Archive `faculty-portal/` and obsolete faculty docs via an annotated Git tag (`archive/dual-portal-v1`) after extracting reusable utilities, remove them from the working tree, and promote `student-portal/` to the sole standalone Next.js 16 root application (updating CI, `.gitignore`, `scripts/clean-next.mjs`, root `README.md`, and `db_instruction.md`).
  * Consolidate Supabase onto one canonical idempotent schema grounded on `schema.sql` (removing conflicting `001_initial_schema.sql`), add bounded persistence for learner style memory, mistakes, and caliber profile, preserve existing Supabase/local login, and fix OAuth onboarding, password-reset completion, consistent route gating, optimistic-write rollback, and shared-device `localStorage` leaks.
  * Strip all RVCE references, USNs, and institutional course codes across source, metadata, tests, and docs.
  * Deliver **28 curated college-agnostic concepts across Sem 1–7** grounded in the 4-year AI & ML progression (deepening all 24 existing Sem 1–6 concepts + adding 4 Sem 7 concepts: *Shapley Values & Integrated Gradients*, *Reinforcement Learning & Bellman Optimization*, *Fairness, Calibration & Stream Drift Metrics*, and *Agentic Memory & Vector Retrieval*), with **By Sem 1–7** and **By Math Pillar** layouts on `/map` and non-empty Year 1–4 progress filtering.
  * Strengthen every concept's bridge (**What it is**, **Where ML uses it**, **Why it matters**, **Behind the Code** with accurate semantic line mappings, colocated `libraryShortcut` + `symbols[]`, real conceptual quiz distractors, and concept-specific practice prompts).
  * Support arbitrary outside-syllabus math queries via **Lightweight AI Math-to-ML Bridge Cards** triggered from `Cmd/Ctrl+K`, Map search, and the Tutor drawer, saved as local LRU bookmarks with links into related core syllabus concepts.
  * Decompose `BridgeWorkspace.tsx` around a `useWorkspaceController` reducer and mount a collapsible workspace-level **Agentic Tutor Drawer** backed by bounded multi-turn SSE `/api/explain`, visible/editable **Learner Style Memory**, explicit **Apply / Undo** action cards (`set_sim_params`, `apply_preset`, `flag_weak_root`, `jump_to_prereq`, `open_bridge_card`), distributed rate limiting, structured SRE telemetry, and offline local helper fallback.
  * Upgrade 2D and targeted lazy-loaded 3D visualizers (`next/dynamic`) to mathematically verified, clearly labeled simulations with **2–3 Named Presets + 1–2 Primary Sliders + Expandable "All Parameters" + Reset**, persistent single-context WebGL with GPU cleanup, and pure unit-testable math modules.
  * Enforce unified SSR-safe `<MathRichText>` KaTeX rendering everywhere (with strict Vitest CI check), OKLCH light/dark mode (no FOUC) across DOM/Canvas/Three.js/React Flow, `Cmd/Ctrl+K` palette (`cmdk`), offline banner, WCAG AA accessibility (focus traps, keyboard controls, contrast, `prefers-reduced-motion`), mobile `dvh` layout, and rewritten Vitest + Playwright test suites.

* **Out-of-Scope Non-Goals:**
  * Maintaining or deploying any faculty portal, class confusion heatmap, or faculty notation-alignment workflow in the active working tree.
  * Full saved `/topic/[slug]` workspaces, Supabase `custom_topics` tables, or custom parameterized visual templates for outside-syllabus math topics.
  * Executing arbitrary LLM-generated JavaScript, Canvas, or Python code in the browser or on the server.
  * Full Service Worker / PWA offline caching of authenticated Next.js App Router SSR responses (use lightweight offline-aware degradation + local storage instead).
  * Unbounded autonomous multi-step server-side AI loops or silent client state mutations without student Apply/Undo visibility.
  * Audio TTS recaps, social leaderboards, or college/institution-specific course codes and USN fields.

---

## Alternatives Weighed

* **Full Saved Workspace (`/topic/[slug]`) + Declarative Visual Templates for Outside-Syllabus Topics:** Rejected by author — full generated workspaces (~2,500–4,000 tokens per uncached topic) carry significantly higher Groq quota burn, longer latency, extra Supabase `custom_topics` migration/sync complexity, and visual-template mismatch risks compared to Lightweight AI Math-to-ML Bridge Cards (~500–800 tokens, local bookmarks, links back into core syllabus concepts).
* **Rebalancing Only the Existing 24 Concepts Across Sem 1–7 Without Expanding Count:** Rejected by author — leaves upper semesters sparse and omits core 4th-year Sem 7 AI/ML math foundations evidenced in the syllabus PDFs (*Explainable AI Attribution*, *Reinforcement Learning / Bellman Optimization*, *Fairness & Stream Drift Metrics*, *Agentic Memory & Vector Retrieval*). Expanding to 28 concepts while deepening all 24 existing concepts fills Sem 7 authentically.
* **Keeping `archive/faculty-portal/` On Disk With Config Ignores:** Rejected by author — keeping dead Next.js code on disk requires ongoing exclusion rules across `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, and Tailwind v4 scanning and adds search noise. Archiving via an annotated Git tag (`archive/dual-portal-v1`) and deleting `faculty-portal/` from the active working tree preserves full history with zero build contamination.
* **Keeping `student-portal/` in a Subdirectory:** Rejected by author — keeping the app nested preserves dual-portal repo layout instead of making the repository a clean standalone root student portal.
* **Silent Autonomous Agent Mutations vs. Propose-Then-Confirm Action Cards:** Rejected during Goldfish review — silent LLM mutation of weak queues, memory, or simulations introduces prompt-injection risk, ghost database IDs, and confusing UX. Explicit Apply/Undo cards plus editable Tutor Memory deliver the agentic workflow safely.
* **Pure 2D SVG (Dropping 3D Entirely) vs. Targeted Lazy-Loaded 3D:** Pure 2D SVG avoids WebGL entirely, but keeping lazy-loaded 3D strictly for genuinely 3D math geometry (Loss Surface, PCA/Eigen, 3D Vectors) with single-context in-place updates and GPU disposal preserves high geometric intuition without bundle bloat or context leaks.
* **Full PWA Service Worker Offline Cache vs. Offline-Aware Degradation:** Rejected during Goldfish review — Service Workers over `@supabase/ssr` App Router routes risk stale auth caching bugs, while bundled curriculum data + `localStorage` + an `online`/`offline` banner and local deterministic helper cover offline study reliably.

---

## Key Decisions & Staging for Next Steps

All architectural trade-offs are resolved and locked for formal design drafting (`/egm-draft`):

1. **Repo & Archival:** Extract reusable UI utilities from `faculty-portal/`, tag `HEAD` as `archive/dual-portal-v1`, delete `faculty-portal/` and obsolete faculty docs, promote `student-portal/` to repository root in an isolated migration step, merge `.gitignore`, update `.github/workflows/ci.yml`, and reconcile root docs (`README.md`, `db_instruction.md`).
2. **Curriculum (28 Concepts, Sem 1–7, College-Agnostic):** Deepen all 24 existing Sem 1–6 concepts (fixing code-line mappings, quizzes, practice prompts, visualizers, and removing all RVCE codes/mentions) and add 4 Sem 7 concepts (*Shapley Values & Integrated Gradients*, *Reinforcement Learning & Bellman Optimization*, *Fairness, Calibration & Stream Drift Metrics*, *Agentic Memory & Vector Retrieval*).
3. **Outside-Syllabus Flow:** Ship **Lightweight AI Math-to-ML Bridge Cards** (~500–800 tokens, KaTeX + NumPy + links to core syllabus concepts, local LRU bookmarks) accessible from `Cmd/Ctrl+K`, Map search, and Tutor drawer.
4. **Agentic Tutor & Auth/DB Consolidation:** Consolidate onto one canonical idempotent Supabase schema grounded on `schema.sql`, add bounded learner-style memory + mistakes + caliber sync, fix OAuth/password-reset/route-gating/shared-device leaks, mount a collapsible Tutor Drawer coordinated with `useWorkspaceController`, use Apply/Undo action cards + distributed rate limits + structured SRE telemetry + offline local fallback.
5. **Simulations, KaTeX & UI/UX Polish:** Pure unit-testable simulation engines driving labeled multi-parameter 2D and lazy-loaded targeted 3D scenes (Presets + Primary Sliders + Expandable All Parameters + Reset), single SSR-safe `<MathRichText>` KaTeX pipeline with CI strict-parse gate, OKLCH dark mode (no FOUC) wired into Canvas/Three.js/React Flow, `Cmd/Ctrl+K` palette, WCAG AA compliance, mobile `dvh` layout, and rewritten Vitest + Playwright suites.
