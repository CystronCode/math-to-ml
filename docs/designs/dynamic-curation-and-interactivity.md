# Dynamic Curation, Customization & Interactive Learning Engine

* **Author:** Jairaj S
* **Status:** In Review
* **Date:** 2026-12-27

--------------------------------------------------------------------------------

## Overview

Math → AI currently presents itself as an adaptive, AI-assisted learning workspace, yet behaves at runtime like a static 28-card catalog with disconnected fallback stubs. This design replaces passive static listings and unwired endpoints with a working curation, customization, and interactive verification loop across [ConceptMapView.tsx](../../src/components/ConceptMapView.tsx), [BridgeWorkspace.tsx](../../src/components/BridgeWorkspace.tsx), [GlobalAdvisorDrawer.tsx](../../src/components/GlobalAdvisorDrawer.tsx), [PortalProvider.tsx](../../src/components/PortalProvider.tsx), and the server AI routes under [explain/route.ts](../../src/app/api/explain/route.ts).

Under this architecture, a student states a concrete learning target or edits their own study playlist, receives a graph-verified and mastery-weighted track, interacts with live simulation missions that verify parameter manipulation on the plot, generates cached full lessons for outside-syllabus topics, and sees transparent provider diagnostics whenever an LLM key fails rather than silent static placeholder text.

## The Problem

An end-to-end audit of the live application ([README.md](../../README.md), [concepts.ts](../../src/data/concepts.ts), [simulations.ts](../../src/lib/simulations.ts), and [schema.sql](../../supabase/schema.sql)) identified six root defects that make the product feel static and unfulfilled:

1. **Static catalog wall with no real curation or playlist customization**: Opening `/map` ([ConceptMapView.tsx](../../src/components/ConceptMapView.tsx)) always renders 4 rigid semester-filtered cards followed by all 28 static cards. Changing a study goal in [GlobalModals.tsx](../../src/components/GlobalModals.tsx) only changes a default tab string (`intuition`, `balanced`, or `exam`); it never curates a goal-specific sequence, prunes already-mastered concepts, inserts missing prerequisites, or lets the student pin, reorder, or customize their own active study track.
2. **Unwired dynamic topic pages ("fake promise" stubs)**: Clicking "Open Dynamic Workspace" routes to [topic/[slug]/page.tsx](../../src/app/topic/%5Bslug%5D/page.tsx), which never invokes [api/topics/generate/route.ts](../../src/app/api/topics/generate/route.ts) and never reads client storage. When Supabase is unconfigured or the slug is not yet stored, it renders hardcoded boilerplate (`x = np.random.randn(16, 4)`) paired with an unrelated 1D gradient-descent parabola.
3. **Unmounted parameterized simulation renderer and passive plots**: [DynamicSimulationRenderer.tsx](../../src/components/DynamicSimulationRenderer.tsx) is dead code imported by zero components. Even on core concepts, [CanvasVisualizer.tsx](../../src/components/CanvasVisualizer.tsx) and [ThreeMathVisualizer.tsx](../../src/components/ThreeMathVisualizer.tsx) are passive displays: moving a slider never verifies whether the student achieved a mathematical condition (such as stabilizing step size below `2 / curvature` or aligning orthogonal vectors) and never feeds into concept mastery.
4. **Fragmented LLM provider integration and silent failure swallowing**:
   * [api/status/route.ts](../../src/app/api/status/route.ts) checks only `GROQ_API_KEY`, reporting `aiConfigured: false` even when `GEMINI_API_KEY` is present.
   * [api/topics/generate/route.ts](../../src/app/api/topics/generate/route.ts) and [api/quiz/generate/route.ts](../../src/app/api/quiz/generate/route.ts) ignore `GEMINI_API_KEY` completely, causing "Today's 3-Minute Check" ([DailyCheckCard.tsx](../../src/components/DailyCheckCard.tsx)) to serve the same 3 static questions repeatedly.
   * [api/explain/route.ts](../../src/app/api/explain/route.ts) calls a retired `gemini-2.0-flash` endpoint (`HTTP 404`), sends Vertex AI keys (`AQ....`) to the Google AI Studio endpoint (`generativelanguage.googleapis.com`) without key-type routing or diagnostics, hardcodes `actions: []` on the Gemini path (disabling all interactive Apply/Undo actions), and swallows `403`/`404` upstream errors into generic local text without notifying the user why live AI is offline.
5. **Disconnected probabilistic mastery and static workspace layout**: [masteryModel.ts](../../src/lib/masteryModel.ts) writes Beta-Bernoulli beliefs to isolated `localStorage` keys outside [guestStorage.ts](../../src/lib/guestStorage.ts) and [PortalProvider.tsx](../../src/components/PortalProvider.tsx). Submitting the Readiness Check inside [BridgeWorkspace.tsx](../../src/components/BridgeWorkspace.tsx) still uses static `getQuizForConcept()` items and never updates `masteryModel.ts`. Furthermore, selecting a persona or depth mode does not customize the workspace panel priority (for example, code-focused builders still have to click past prose tabs to reach [EquationCodeXRay.tsx](../../src/components/EquationCodeXRay.tsx)).
6. **Chat-only advisor that cannot curate the workspace**: [GlobalAdvisorDrawer.tsx](../../src/components/GlobalAdvisorDrawer.tsx) and [AgenticTutorDrawer.tsx](../../src/components/AgenticTutorDrawer.tsx) only suggest single-node jumps. They cannot assemble and activate a multi-step custom study track on `/map` or customize workspace focus modes.

## Goals

* **Goal-Driven Curation & Editable Study Tracks**: Replace the static top of `/map` with an interactive **Active Study Track & Curation Builder**. Students can enter or pick a concrete goal (e.g., *"Understand Transformers from scratch"*, *"Debug backprop matrix shapes"*, *"Revise Probability & KL Divergence"*, or an arbitrary custom prompt) to generate a topologically ordered 3–7 step track weighted by their probabilistic mastery, and can manually pin, remove, reorder, or change the focus mode of any step.
* **True On-Demand Dynamic Topic Workspaces**: Wire `/topic/[slug]` end-to-end so uncached topics trigger live structured generation via `/api/topics/generate`, render an interactive JSON-driven simulation through `DynamicSimulationRenderer`, persist across reloads in both `guestStorage` (for guests) and Supabase `public.concepts` (for signed-in users), and allow user-triggered regeneration with custom focus constraints.
* **Interactive Simulation Missions & Domino Mastery**: Mount `DynamicSimulationRenderer` inside `BridgeWorkspace`, attach an interactive **Lab Mission** to every simulation (evaluating live slider parameters against a target mathematical invariant), and unify Beta-Bernoulli probabilistic mastery inside `PortalProvider` so quiz results and completed lab missions dynamically update concept beliefs, prerequisite root beliefs, and workspace panel emphasis.
* **Unified Multi-Provider Agentic AI with Honest Health Diagnostics**: Consolidate Groq, Google AI Studio (`AIza...`), and Vertex AI Express (`AQ....`) handling into a single server adapter (`src/lib/llmProvider.ts`) supporting structured JSON output, bounded tool execution ([agentTools.ts](../../src/lib/agentTools.ts)), action proposals (`curate_study_track`, `pin_to_track`, `set_sim_params`, `apply_preset`, `flag_weak_root`, `jump_to_prereq`, `open_dynamic_topic`), and explicit upstream health/error reporting via `/api/status`.
* **Persona-Customized Workspace Layout**: Adapt `BridgeWorkspace` section ordering and default expanded panels based on the student's active goal and mastery probability while preserving manual override controls.

## Non-Goals

* **Unbounded Autonomous Background Agents**: All LLM tool loops remain capped at 3 server iterations per user request, and all state-mutating client actions require an explicit user click (Apply with one-click Undo).
* **Arbitrary Server or Browser `eval()` Execution**: All parameterized plots continue to evaluate exclusively through [safeExpr.ts](../../src/lib/safeExpr.ts); executing arbitrary user Python via a remote container or bundling a multi-megabyte WebAssembly Python runtime is out of scope for this milestone.
* **Faculty or Multi-Tenant Classroom Portals**: Role gating remains strictly `student` and `admin` ([AdminConsoleView.tsx](../../src/components/AdminConsoleView.tsx)).
* **Visual Redesign Away from the Editorial System**: All new curation and interactive controls retain the warm archival paper / dark obsidian palette, `Newsreader` + `DM Sans` + `JetBrains Mono` typography, 4-point spacing, and user-driven motion rules established in [globals.css](../../src/app/globals.css).

## Open Questions

* None open at draft boundary; provider routing and guest/cloud persistence boundaries are specified below for review stress-testing.

## Critical User Journeys (CUJs)

### CUJ 1: Goal-Driven Curation & Manual Playlist Customization on `/map`

* **Given**: A student opens `/map` in Guest Mode or signed-in mode with `Chain Rule` marked low mastery (`P < 0.45`) and `Matrices` marked high mastery (`P >= 0.75`).
* **When**: The student selects or types a target goal in the Curation Bar (for example, *"Understand Backpropagation & LoRA fine-tuning"*) and clicks **Curate My Track**, then reorders one step and pins an extra topic.
* **Then**: The portal computes and persists an ordered `CuratedTrack` that skips `Matrices` (already mastered), puts `Chain Rule` first with `intuition` + `simulation_mission` focus, places `Jacobians`, `Backpropagation`, and a dynamic `LoRA Fine-Tuning` step after it, renders live completion checkboxes and step focus badges on `/map` (pushing the full 28-concept reference catalog into a secondary collapsible/filterable browser below), and retains all manual edits across reloads.

### CUJ 2: End-to-End Dynamic Topic Workspace with Mounted Parameterized Plot

* **Given**: A student searches `"Kalman Filter"` on `/map`, in [CommandPalette.tsx](../../src/components/CommandPalette.tsx), or via an Advisor action card, and opens `/topic/kalman-filter`.
* **When**: The slug is not in the static 28-concept seed or cache.
* **Then**: `/topic/kalman-filter` shows an explicit generation progress state, calls `POST /api/topics/generate` using the unified LLM provider, validates the returned `Concept` + `DynamicSimSpec` (`function_plot_1d`, `bar_comparison`, or `vector_transform_2d` verified through `evaluateSafeExpr`), caches the result in `guestStorage` (and `public.concepts` when authenticated), and renders `BridgeWorkspace` with a working interactive slider plot in `DynamicSimulationRenderer`, a daily-life analogy, synchronized code notes, and a **Customize / Regenerate** control.

### CUJ 3: Hands-On Simulation Lab Mission & Probabilistic Mastery Domino Update

* **Given**: A student opens `/concept/grad-descent` (or any concept workspace) where their current probabilistic mastery is `50%` (`balanced` mode).
* **When**: The student reads the inline **Lab Mission** above the simulation sliders (e.g., *"Trigger divergence by setting η > 2/a, then stabilize η below 2/a with curvature a >= 1.5"*), drags the sliders until the live mathematical predicate passes, and completes an adaptive 3-tier diagnostic check fetched from `POST /api/quiz/generate`.
* **Then**: The Lab Mission transitions to verified immediately upon parameter satisfaction, `PortalProvider` updates the concept's Beta-Bernoulli belief and propagates a `0.35x` domino update to its direct prerequisites, the workspace displays the updated mastery percentage and recommended depth tier without hydration mismatch, and the step marks complete in the student's `CuratedTrack`.

### CUJ 4: Workspace-Mutating Agentic Advisor & Honest Key Diagnostics

* **Given**: A student opens `Ask AI Advisor` on `/map` and asks *"I have an ML coding interview tomorrow and my linear algebra shapes are weak — set up a focused plan"*.
* **When**: `/api/explain` runs its bounded tool loop (`get_student_state` → `search_curriculum` → `get_concept_lineage`) through `src/lib/llmProvider.ts`.
* **Then**: The reply includes the collapsible tool trace plus a validated `curate_study_track` action card; clicking **Apply** updates the live `CuratedTrack` on `/map` with a one-click **Undo** button. Conversely, if the configured `GEMINI_API_KEY` or `GROQ_API_KEY` returns `401`/`403`/`404`, `/api/status` and the Advisor header display an explicit, plain-English provider diagnostic (for example, distinguishing a Vertex AI key requiring Google Cloud project credentials from a Google AI Studio `AIza...` key) while clearly labeling local graph-computed fallbacks.

## Technical Plan (Architecture)

The system upgrades five architectural boundaries while reusing `PortalProvider`, `guestStorage`, `safeExpr`, `BridgeWorkspace`, and Supabase RLS tables:

```mermaid
flowchart TD
  subgraph UI["Client Workspace (Next.js App Router)"]
    Curator["Curation Bar & Active Track (/map)"]
    TopicLoader["Dynamic Topic Loader (/topic/[slug])"]
    Studio["Customized BridgeWorkspace (/concept/[id] & /topic/[slug])"]
    DynSim["DynamicSimulationRenderer + Interactive Lab Missions"]
    Advisor["GlobalAdvisorDrawer & AgenticTutorDrawer"]
    Store["PortalProvider + guestStorage v4 (Track, Beliefs, Generated Topics)"]
  end

  subgraph Server["Next.js Route Handlers"]
    CurateAPI["POST /api/curate"]
    GenTopicAPI["POST /api/topics/generate"]
    GenQuizAPI["POST /api/quiz/generate"]
    ExplainAPI["POST /api/explain"]
    StatusAPI["GET /api/status"]
    Adapter["Unified LLM & Tool Adapter (src/lib/llmProvider.ts)"]
  end

  subgraph Backing["Persistence & Math Engines"]
    Graph["Prerequisite DAG + Topological Curator (src/lib/curationEngine.ts)"]
    SafeMath["Safe Expression & Mission Evaluator (src/lib/safeExpr.ts)"]
    DB["Supabase Postgres (profiles, concepts, review_schedule, tutor_messages)"]
  end

  Curator <--> Store
  Studio <--> Store
  Studio --> DynSim
  DynSim --> SafeMath
  TopicLoader --> GenTopicAPI
  TopicLoader <--> Store
  Curator --> CurateAPI
  Studio --> GenQuizAPI
  Advisor --> ExplainAPI
  CurateAPI --> Graph
  CurateAPI --> Adapter
  GenTopicAPI --> Adapter
  GenQuizAPI --> Adapter
  ExplainAPI --> Adapter
  StatusAPI --> Adapter
  Adapter --> DB
  Store <--> DB
```

### 1. Unified Multi-Provider LLM & Diagnostic Adapter (`src/lib/llmProvider.ts`)

Instead of scattering raw `fetch('https://api.groq.com/...')` calls across three routes and partial Gemini code in a fourth, all server routes call one adapter:

* **Provider Detection & Fallback Order**:
  1. If `GROQ_API_KEY` is set, target Groq `llama-3.3-70b-versatile` (OpenAI-compatible JSON & tool-calling format).
  2. Else if `GEMINI_API_KEY` is set:
     * Keys starting with `AIza` route to Google AI Studio (`generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent` with `responseMimeType: 'application/json'`).
     * Keys starting with `AQ.` route to Vertex AI Express (`aiplatform.googleapis.com/v1beta1/publishers/google/models/gemini-2.5-flash:generateContent`).
  3. If an upstream call returns `401`, `403`, `404`, or `429`, the adapter records a structured `ProviderDiagnostic` (`code`, `provider`, `remediationHint`) returned in the API response and `/api/status`, then cleanly invokes the deterministic graph/math engine so the student still gets working curation or quizzes with an honest status badge instead of silent failure.
* **Bounded Agentic Tool Loop**: Runs up to 3 tool-execution turns against [agentTools.ts](../../src/lib/agentTools.ts) (`get_student_state`, `search_curriculum`, `get_concept_lineage`, `evaluate_math`, `check_matmul_shape`) before emitting the validated JSON response `{ answer, actions, toolTrace, memoryHint }`.

### 2. Graph-Grounded Curation & Custom Playlist Engine (`src/lib/curationEngine.ts`)

Curation must never depend solely on an LLM prompt—it must be mathematically grounded in the prerequisite DAG and work identically offline:

* **Deterministic Graph Curator**: Given a target concept set (matched from goal presets, keyword/fuzzy search, or LLM intent extraction), the student's `masteryBeliefs`, and their `LearnerPersona`:
  1. Expands required upstream prerequisites via `getRecursiveRoots`.
  2. Filters out prerequisites where `P(mastered) >= 0.75` (marking them as *"Skipped — already solid (click to include)"* so customization stays transparent).
  3. Orders remaining nodes topologically from foundational math root to target ML topic (capped at 6 active steps, with any outside-syllabus target appended as a dynamic `/topic/[slug]` step).
  4. Assigns each step an actionable `stepFocus` (`intuition_analogy`, `lab_mission`, `code_xray`, or `derivation_check`) derived from `persona` and `P(mastered)`.
* **Full User Customization**: Students can add any core or custom topic to their active `CuratedTrack`, reorder steps up/down, toggle a step's `stepFocus`, mark steps done, or switch between saved tracks.

### 3. Unified Reactive State (`guestStorage` v4 + `PortalProvider` + Supabase)

* Upgrades `LocalWorkspaceState` from `version: 3` to `version: 4` (auto-migrating v2/v3 snapshots without data loss) to hold:
  * `masteryBeliefs: Record<string, MasteryBelief>` (moving probabilistic beliefs out of isolated `localStorage` reads into `useSyncExternalStore`, eliminating SSR hydration mismatches).
  * `curatedTrack: CuratedTrack | null` (active customized playlist + step completion states).
  * `generatedConcepts: Record<string, Concept>` (LRU-capped at 12 locally generated `/topic/[slug]` workspaces so guest users get instant reload persistence without requiring Supabase).
  * `completedMissions: Record<string, boolean>` (tracks verified hands-on simulation missions).
* For signed-in Supabase users, `curatedTrack` and compact `masteryBeliefs` persist inside `public.profiles` (`curated_track jsonb` additive column + `learner_memory`), while generated topics persist in `public.concepts`.

### 4. Interactive Simulation Missions & Dynamic Workspace Customization

* **Mounted Parameterized Simulations**: `Concept` is extended with optional `dynamicSim?: DynamicSimSpec`, `dailyLifeExample?: string`, and `labMission?: SimLabMission`. Inside `BridgeWorkspace`, if `concept.dynamicSim` is present, the simulation stage renders `DynamicSimulationRenderer`; otherwise it renders `CanvasVisualizer` / `ThreeMathVisualizer`.
* **Verified Lab Missions**: Every `VizType` in `simulations.ts` and every `DynamicSimSpec` includes a `SimLabMission` (prompt, hint, and safe numeric predicate over current slider `params`, evaluated via `evaluateSafeExpr`). When the student manipulates sliders to satisfy the predicate (for example, `lr * curvaturea < 2 && lr * curvaturea > 1.2` or `abs(angledeg - 90) <= 2`), the UI confirms completion live, awards a weighted probabilistic mastery boost (`recordDominoAttempt`), and advances the active track step.
* **Persona-Customized Studio Ordering**:
  * When `persona === 'builder'` (or active track `stepFocus === 'code_xray'`), `BridgeWorkspace` defaults to or highlights the Equation ↔ NumPy X-Ray and shape checker directly alongside the simulation, without hiding Tab 1.
  * When `P(mastered) < 0.45` (or `stepFocus === 'intuition_analogy'`), `BridgeWorkspace` defaults to `intuition` depth, expands the **Daily Life Analogy + Lab Mission** path first, and tucks formal exam derivations behind an explicit toggle.
  * Readiness Check inside `BridgeWorkspace` fetches fresh adaptive 3-tier diagnostics from `/api/quiz/generate` (with a **"New Adaptive Set"** button) and updates `PortalProvider.recordDominoAttempt` on submission.

## Alternatives Considered

### Alternative A: Pure LLM-Prompted Curation Without Deterministic DAG Resolution

* **Pros**: Fewer lines of TypeScript in `curationEngine.ts`; relies entirely on the model to pick and order topics.
* **Cons**: Hallucinates non-existent concept IDs, orders advanced Sem 6 topics before unmastered Sem 1 prerequisites, and breaks completely when the API key is missing, rate-limited, or invalid.
* **Reason for Rejection**: Rejected by author: violates the requirement for real working curation rather than fragile text promises. Pairing LLM intent parsing (when online) with deterministic DAG topological sorting and Beta-Bernoulli pruning guarantees valid, working curation in 100% of sessions.

### Alternative B: Dedicated Multi-Table Relational Playlist Schema (`study_tracks`, `study_track_items`, `concept_beliefs`)

* **Pros**: Normalized relational queries for analytics across thousands of playlists.
* **Cons**: Requires three additional RLS tables, multi-query waterfall hydration in `PortalProvider`, and diverges sharply from the single-snapshot `guestStorage` model used in Guest Mode.
* **Reason for Rejection**: Rejected by author: unnecessary schema complexity (YAGNI) for a single-learner workspace where an active track has 3–10 steps and fits under 4 KB in `profiles.curated_track jsonb` mirrored 1:1 with `guestStorage` v4.

### Alternative C: Bundling In-Browser Pyodide (WebAssembly CPython + NumPy) for Every Workspace

* **Pros**: Allows arbitrary Python code execution inside `EquationCodeXRay`.
* **Cons**: Adds a ~15–25 MB cold WebAssembly download on student laptops/phones, introduces main-thread or WebWorker hang risks on infinite loops, and slows initial workspace interactivity.
* **Reason for Rejection**: Rejected by author: live interactive verification is achieved at zero bundle cost through `DynamicSimulationRenderer` + `evaluateSafeExpr` Lab Missions and interactive tensor-shape controls, keeping page transitions instantaneous.

--------------------------------------------------------------------------------

## Non-Functional Requirements

* **Security & Safe Evaluation**:
  * All generated `DynamicSimSpec` expressions and `SimLabMission` predicates MUST validate through `evaluateSafeExpr` at generation time before caching or rendering; any expression failing tokenization or whitelisted function checks is rejected and replaced by a verified fallback spec.
  * Server guardrails (`checkGuardrails`) run across `/api/explain`, `/api/topics/generate`, `/api/quiz/generate`, and `/api/curate`.
  * API keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) remain strictly server-only environment variables; `/api/status` exposes only boolean availability, provider type, and sanitized error codes—never key prefixes or raw upstream secrets.
* **Performance & Token Budget**:
  * `PortalProvider` reads `guestStorage` v4 through `useSyncExternalStore` with memoized JSON parsing so slider drags (60 FPS local state) never trigger workspace-wide storage serialization until mission completion or explicit save.
  * Tool-calling loops in `llmProvider.ts` enforce an 8-second per-call timeout and a hard cap of 3 tool iterations (`maxOutputTokens <= 950`).
* **Backward Compatibility & Migration**:
  * `guestStorage.ts` migrates `mathtoml:workspace:v3` (and legacy `mathtoml:belief:*` keys) into `mathtoml:workspace:v4` automatically on first load.
  * `supabase/schema.sql` uses `alter table public.profiles add column if not exists curated_track jsonb` so existing deployments upgrade idempotently without data loss.

--------------------------------------------------------------------------------

### Additional Resources

* Baseline architecture context: [standalone-student-portal.md](./standalone-student-portal.md)
* Canonical database schema: [schema.sql](../../supabase/schema.sql)
* Setup documentation: [db_modification.md](../../db_modification.md) and [ai_setup.md](../../ai_setup.md)

--------------------------------------------------------------------------------

## Detailed Implementation Plan

### Target Files to Create/Modify

#### 1. `src/lib/types.ts` (Modify)

* **Type / Scope**: Core TypeScript Domain Contracts
* **Rationale**: Unify curation tracks, simulation lab missions, dynamic simulation specs, provider diagnostics, and expanded agentic actions in one canonical type module.
* **Proposed Changes**:
  * Add `StepFocus = 'intuition_analogy' | 'lab_mission' | 'code_xray' | 'derivation_check'`.
  * Add `CuratedStep { id: string; conceptId: string; title: string; isDynamic?: boolean; focus: StepFocus; reason: string; completed: boolean }` and `CuratedTrack { id: string; goalTitle: string; steps: CuratedStep[]; skippedMasteredIds: string[]; updatedAt: string }`.
  * Add `SimLabMission { id: string; prompt: string; hint: string; successPredicate: string; successSummary: string }` (evaluated safely over slider params via `evaluateSafeExpr`).
  * Extend `Concept` with optional `dailyLifeExample?: string`, `dynamicSim?: DynamicSimSpec`, `labMission?: SimLabMission`, and `isDynamic?: boolean`.
  * Extend `MasteryBelief { conceptId: string; alpha: number; beta: number; updatedAt: string }` into `types.ts`.
  * Extend `PortalStatus` with `aiProvider: 'groq' | 'gemini_studio' | 'vertex_express' | 'none'` and `aiDiagnostic?: string | null`.
  * Extend `TutorProposedAction` discriminated union with:
    * `{ id: string; type: 'curate_study_track'; label: string; reason: string; goalTitle: string; conceptIds: string[] }`
    * `{ id: string; type: 'open_dynamic_topic'; label: string; reason: string; topic: string; slug: string }`

#### 2. `src/lib/validation.ts` (Modify)

* **Type / Scope**: Zod Request & Action Validation Schemas
* **Rationale**: Enforce strict server and client validation for curation requests, new agentic action variants, and generated topic payloads.
* **Proposed Changes**:
  * Add `curateRequestSchema` (`goalText: z.string().trim().min(2).max(200)`, `persona`, `year`, `masteryProbabilities: z.record(z.string(), z.number().min(0).max(1)).optional()`).
  * Extend `tutorProposedActionSchema` with `curate_study_track` (validating `conceptIds` length 1..7) and `open_dynamic_topic` (validating normalized `slug`).
  * Add `generatedConceptPayloadSchema` validating LLM-generated `Concept` fields + `dynamicSimSpecSchema` + `labMission`.

#### 3. `src/lib/llmProvider.ts` (Create)

* **Type / Scope**: Server Multi-Provider LLM & Tool-Loop Adapter
* **Rationale**: Eliminate fragmented Groq-only endpoints and silent Gemini `403`/`404` failures by centralizing provider detection, structured JSON generation, tool execution, and diagnostic reporting.
* **Proposed Changes**:
  * Export `detectConfiguredProvider(): { provider: PortalStatus['aiProvider']; apiKey: string | null; model: string; configWarning: string | null }`:
    * `GROQ_API_KEY` → `provider: 'groq'`, `model: 'llama-3.3-70b-versatile'`.
    * `GEMINI_API_KEY` starting with `AIza` → `provider: 'gemini_studio'`, `model: 'gemini-2.5-flash'` on `generativelanguage.googleapis.com/v1beta`.
    * `GEMINI_API_KEY` starting with `AQ.` → `provider: 'vertex_express'`, `model: 'gemini-2.5-flash'` on `aiplatform.googleapis.com/v1beta1/publishers/google`.
    * Other `GEMINI_API_KEY` formats → `provider: 'gemini_studio'` with `configWarning` explaining expected `AIza...` (Google AI Studio) vs `AQ....` (Vertex AI Express) key formats.
  * Export `generateStructuredJson<T>(opts: { systemPrompt: string; userPrompt: string; schema: ZodType<T>; timeoutMs?: number }): Promise<{ ok: true; data: T; provider: string; model: string } | { ok: false; diagnostic: string }>`.
  * Export `runAgenticTurn(opts: { systemPrompt: string; history: Array<{ role: 'user' | 'assistant'; content: string }>; question: string; userContext?: UserLearningContext }): Promise<{ ok: true; answer: string; rawActions: unknown; memoryHint: string | null; toolTrace: string[]; model: string } | { ok: false; diagnostic: string; toolTrace: string[] }>` executing up to 3 tool rounds against `AGENT_TOOLS_SCHEMA` / `executeAgentTool` for both Groq function-calling and Gemini `functionDeclarations`.

#### 4. `src/lib/curationEngine.ts` (Create)

* **Type / Scope**: Pure Deterministic DAG Curation & Playlist Engine
* **Rationale**: Guarantee real, mathematically ordered study curation whether live AI is online or offline, driven by prerequisite lineage, mastery probabilities, and user goals.
* **Proposed Changes**:
  * Export `CURATION_PRESETS` (5 concrete outcome templates: *Transformers & Self-Attention from Scratch*, *Backpropagation & Tensor Shape Debugging*, *Optimization, Curvature & Adam*, *Probability, Cross-Entropy & Diffusion*, and *Explainable AI & RL Foundations*).
  * Export `buildCuratedTrack(input: { goalTitle: string; targetIds: string[]; customTopics?: string[]; beliefs: Record<string, MasteryBelief>; progress: Record<string, MasteryStatus>; persona: LearnerPersona }): CuratedTrack`:
    * Collects recursive prerequisites via `getRecursiveRoots`.
    * Marks prerequisites with `P >= 0.75` or `progress === 'solid'` into `skippedMasteredIds` (unless explicitly in `targetIds`).
    * Performs Kahn topological sort so foundational Sem 1–3 roots always precede dependent Sem 4–7 concepts.
    * Assigns `focus: StepFocus` per step (`P < 0.45` → `'intuition_analogy'`; `persona === 'builder'` → `'code_xray'`; `persona === 'exam_sprint'` → `'derivation_check'`; default → `'lab_mission'`).
    * Appends any `customTopics` as dynamic `/topic/[slug]` steps (`isDynamic: true`).
  * Export pure playlist mutators: `reorderTrackStep`, `toggleTrackStepComplete`, `setTrackStepFocus`, `pinConceptToTrack`, `removeTrackStep`, and `restoreSkippedPrerequisite`.

#### 5. `src/lib/masteryModel.ts` (Modify)

* **Type / Scope**: Probabilistic Mastery & Daily-Life Analogy Engine
* **Rationale**: Remove direct `window.localStorage` side effects so beliefs live cleanly inside `guestStorage` v4 and `PortalProvider` without SSR hydration mismatches, and expand curated `DAILY_LIFE_EXAMPLES` to cover all 28 core concepts.
* **Proposed Changes**:
  * Refactor `computeDominoBeliefUpdate(beliefs: Record<string, MasteryBelief>, conceptId: string, prereqIds: string[], correct: boolean, depthWeight?: number): Record<string, MasteryBelief>` as a pure state transition returning the updated map.
  * Complete `DAILY_LIFE_EXAMPLES` for all 28 concept IDs in `CONCEPTS` so no core concept falls back to generic boilerplate prose.

#### 6. `src/lib/simulations.ts` & `src/lib/simSchemas.ts` (Modify)

* **Type / Scope**: Simulation Specifications & Verified Lab Missions
* **Rationale**: Turn passive plots into interactive learning checks where manipulating sliders verifies a real mathematical property.
* **Proposed Changes**:
  * In `src/lib/simSchemas.ts`, add `simLabMissionSchema` (`id`, `prompt`, `hint`, `successPredicate`, `successSummary`) and attach optional `labMission` to `functionPlot1DSpecSchema`, `barComparisonSpecSchema`, and `vectorTransform2DSpecSchema`.
  * In `src/lib/simulations.ts`, add a verified `labMission` to each of the 12 `SIMULATION_SPECS` entries (for example, `gd`: stabilize `lr * curvaturea > 0.8` and `lr * curvaturea < 1.9` with `momentum >= 0.4`; `dot`: reach orthogonality `abs(angledeg - 90) <= 3`; `softmax`: sharpen confidence above 85% via temperature `temp <= 0.45`; `attention`: observe unscaled saturation at `dk >= 64`) and export `evaluateLabMission(predicate: string, params: Record<string, number>): boolean` using `evaluateSafeExpr` with lowercase parameter bindings.

#### 7. `src/lib/guestStorage.ts` & `src/components/PortalProvider.tsx` (Modify)

* **Type / Scope**: Client Persistence (v4 Migration) & Global Context State
* **Rationale**: Expose `curatedTrack`, `masteryBeliefs`, `generatedConcepts`, `completedMissions`, and `providerDiagnostic` reactively across all views and sync cleanly with Supabase when authenticated.
* **Proposed Changes**:
  * In `src/lib/guestStorage.ts`: bump `LocalWorkspaceState` to `version: 4` (`mathtoml:workspace:v4`), automatically migrating existing `v3` data plus any `mathtoml:belief:*` keys on first snapshot read; add storage mutators for `curatedTrack`, `masteryBeliefs`, `generatedConcepts` (LRU max 12), and `completedMissions`.
  * In `src/components/PortalProvider.tsx`: expose `curatedTrack`, `setCuratedTrack`, `masteryBeliefs`, `recordAttemptDomino(conceptId, prereqIds, correct, weight)`, `generatedConcepts`, `cacheGeneratedConcept(concept)`, `completedMissions`, `markMissionCompleted(missionKey, conceptId, prereqIds)` (which also triggers `recordAttemptDomino` and auto-checks matching `curatedTrack` steps), and sync `curated_track` JSONB to `public.profiles` when signed in.

#### 8. `supabase/schema.sql` (Modify)

* **Type / Scope**: Idempotent Postgres Schema Upgrade
* **Rationale**: Persist customized study tracks across devices for signed-in users without adding extra join tables.
* **Proposed Changes**:
  * Add `alter table public.profiles add column if not exists curated_track jsonb default null check (curated_track is null or octet_length(curated_track::text) <= 16384);`.

#### 9. `src/app/api/status/route.ts`, `src/app/api/curate/route.ts` (Create), `src/app/api/topics/generate/route.ts`, `src/app/api/quiz/generate/route.ts`, and `src/app/api/explain/route.ts` (Modify)

* **Type / Scope**: Server API Routes
* **Rationale**: Route every AI feature through `llmProvider.ts`, return transparent diagnostics on key errors, and make curation, dynamic workspaces, adaptive quizzes, and agentic actions work across Groq, Gemini, and offline graph mode.
* **Proposed Changes**:
  * `src/app/api/status/route.ts` (Modify): Call `detectConfiguredProvider()` so `aiConfigured`, `aiProvider`, `defaultModel`, and `aiDiagnostic` accurately reflect `GEMINI_API_KEY` and `GROQ_API_KEY`.
  * `src/app/api/curate/route.ts` (Create): Validate `curateRequestSchema`, check `checkGuardrails(goalText)`, extract target syllabus IDs + optional outside-syllabus custom topic via `generateStructuredJson` (falling back to keyword + domain matching when offline/key-errored), run `buildCuratedTrack`, and return `{ track, provider, fallbackUsed, diagnostic }`.
  * `src/app/api/topics/generate/route.ts` (Modify): Route generation through `llmProvider.generateStructuredJson` producing a full `Concept` + validated `DynamicSimSpec` (`evaluateSafeExpr` smoke-tested across 5 sample points before accepting!) + `SimLabMission` + `dailyLifeExample` + 3 concept-specific `quiz` items. Return `{ concept, cached, fallbackUsed, diagnostic }`.
  * `src/app/api/quiz/generate/route.ts` (Modify): Route through `llmProvider.generateStructuredJson` so Gemini and Groq both generate fresh 3-tier (*Intuition → Derivation → Code/Shape Bug*) MCQs targeted at `weakRoots` and `recentMistakes`; when offline, sample and permute distinct unseen questions rather than repeating identical top-3 slices.
  * `src/app/api/explain/route.ts` (Modify): Replace inline Groq/Gemini branches with `runAgenticTurn`, supporting `curate_study_track` and `open_dynamic_topic` action proposals across all providers and returning `diagnostic` whenever an upstream key fails.

#### 10. `src/components/CurationBuilderPanel.tsx` (Create) & `src/components/ConceptMapView.tsx` (Modify)

* **Type / Scope**: Interactive Curation & Custom Study Track UI on `/map`
* **Rationale**: Transform `/map` from a static 28-card wall into an active, user-customizable study workspace.
* **Proposed Changes**:
  * Create `src/components/CurationBuilderPanel.tsx`:
    * Goal input + 1-click concrete outcome chips (`CURATION_PRESETS`) + **Curate My Track** button calling `POST /api/curate`.
    * Renders the active `CuratedTrack` as an interactive ordered workbench: step completion toggle, per-step focus selector (`Intuition`, `Lab Mission`, `Code X-Ray`, `Derivation`), move up/down buttons, remove button, "+ Pin Topic" selector (core or custom outside-syllabus topic), and an expandable *"Skipped N already-solid prerequisites (click any to restore)"* strip.
  * Modify `src/components/ConceptMapView.tsx`:
    * Mount `CurationBuilderPanel` and `DailyCheckCard` at the top of `/map`.
    * Add quick **"+ Pin to My Track"** action buttons directly on curriculum cards and React Flow node inspector so students can hand-curate their playlist while browsing.
    * Display a clear, non-intrusive provider diagnostic note if `status.aiDiagnostic` indicates an invalid/unauthorized API key.

#### 11. `src/components/TopicWorkspaceClient.tsx` (Create) & `src/app/topic/[slug]/page.tsx` (Modify)

* **Type / Scope**: End-to-End Dynamic Topic Loader & Customizer
* **Rationale**: Replace the hardcoded `/topic/[slug]` placeholder stub with real on-demand workspace generation, client/server caching, and user-controlled regeneration.
* **Proposed Changes**:
  * `src/app/topic/[slug]/page.tsx`: Check `getConceptByIdOrSlug(slug)` on the server; pass `{ slug, initialConcept }` to `<TopicWorkspaceClient />`.
  * `src/components/TopicWorkspaceClient.tsx`: If `initialConcept` is null, check `PortalProvider.generatedConcepts[slug]`; if absent, automatically invoke `POST /api/topics/generate` with a transparent step-by-step progress card, save the returned `Concept` into `cacheGeneratedConcept`, and render `<BridgeWorkspace concept={concept} onRegenerateTopic={...} />` with a **"Customize / Regenerate Lesson"** bar (allowing the student to request more code focus, simpler analogy, or formal proof).

#### 12. `src/components/DynamicSimulationRenderer.tsx`, `src/components/CanvasVisualizer.tsx`, & `src/components/BridgeWorkspace.tsx` (Modify)

* **Type / Scope**: Interactive Lab Missions & Persona-Customized Concept Studio
* **Rationale**: Mount `DynamicSimulationRenderer` into the live product, verify hands-on slider experiments, and dynamically adapt studio layout and Readiness Checks to the student's level and goal.
* **Proposed Changes**:
  * In `DynamicSimulationRenderer.tsx` & `CanvasVisualizer.tsx`: Render the interactive **Hands-On Lab Mission** banner (`labMission.prompt`, live progress indicator, hint toggle, and verified completion state evaluated via `evaluateLabMission`), firing `onMissionComplete()` once satisfied.
  * In `BridgeWorkspace.tsx`:
    * Read `masteryBeliefs[concept.id]` from `PortalProvider` (zero SSR hydration mismatch) and compute recommended depth + active track `stepFocus` (via `?focus=` query param or active `curatedTrack` step).
    * Mount `DynamicSimulationRenderer` whenever `concept.dynamicSim` is defined.
    * Reorder/auto-select the active studio view based on `stepFocus` / `preferences.persona` (for example, opening Tab 2 `Behind the Code & Practice` directly when `stepFocus === 'code_xray'`, or highlighting the Lab Mission when `stepFocus === 'lab_mission'`) while keeping all tabs clickable.
    * Wire the Readiness Check modal to `POST /api/quiz/generate` (with a **"Generate Fresh Questions"** button) and call `recordAttemptDomino` on submission so quiz answers update probabilistic mastery across the concept and its prerequisites.
    * Add a **"+ Pin / Mark Step Done in My Track"** button in the studio header.

#### 13. `src/components/GlobalAdvisorDrawer.tsx` & `src/components/AgenticTutorDrawer.tsx` (Modify)

* **Type / Scope**: Workspace-Mutating Agentic Drawers
* **Rationale**: Allow the Advisor and Concept Tutor to execute real curation and customization actions with Undo, and surface honest API key diagnostics instead of silent fallbacks.
* **Proposed Changes**:
  * Handle `curate_study_track` (builds via `buildCuratedTrack`, sets `PortalProvider.setCuratedTrack`, navigates/scrolls to active track, and registers previous track in `undoMap`) and `open_dynamic_topic` (navigates to `/topic/[slug]`).
  * Display upstream `diagnostic` messages clearly when an API key fails authentication (`401`/`403`) or model resolution (`404`).

#### 14. `db_modification.md`, `ai_setup.md` (Modify), & `src/tests/curationAndInteractive.test.ts` (Create)

* **Type / Scope**: Documentation & Automated Verification Suite
* **Rationale**: Document `curated_track` column and `AIza...` vs `AQ....` Gemini key setup, and verify curation, lab missions, provider detection, and domino mastery in CI.
* **Proposed Changes**:
  * Update `db_modification.md` and `ai_setup.md` with the `profiles.curated_track` column and multi-provider key diagnostic rules.
  * Create `src/tests/curationAndInteractive.test.ts` testing:
    1. `buildCuratedTrack` topological ordering, solid-prerequisite skipping (`P >= 0.75`), low-mastery root insertion (`P < 0.45`), and custom dynamic topic appending.
    2. Playlist customization mutators (`reorderTrackStep`, `pinConceptToTrack`, `restoreSkippedPrerequisite`, `setTrackStepFocus`).
    3. `evaluateLabMission` across all 12 core `SIMULATION_SPECS` missions (verifying default params do not prematurely pass and target params pass).
    4. `detectConfiguredProvider` distinguishing Groq, Google AI Studio (`AIza...`), Vertex AI Express (`AQ....`), and unconfigured states.
    5. `guestStorage` v3 → v4 migration preserving existing user progress and beliefs.

### Verification Plan

* **TypeScript Compilation**: `npm run typecheck` (`tsc --noEmit` exits `0`).
* **Static Analysis & Linting**: `npm run lint` (`eslint` exits `0`).
* **Unit & Integration Tests**: `npm test` (`vitest run` passing all existing 23 tests plus `src/tests/curationAndInteractive.test.ts`).
* **Production Build Check**: `npm run build` (verifying zero Server/Client Component boundary errors such as `next/headers` leaks across `/map`, `/concept/[id]`, `/topic/[slug]`, and `/admin`).
* **End-to-End Interactive Smoke Checks (Playwright)**:
  * Curate a custom track on `/map`, reorder/pin a concept, reload, and verify track persistence.
  * Navigate to `/topic/kalman-filter`, verify dynamic generation + live `DynamicSimulationRenderer` canvas + reload persistence.
  * Drag sliders on `/concept/grad-descent` to satisfy the Lab Mission predicate and verify probabilistic mastery + track step completion update live.

--------------------------------------------------------------------------------

*Drafted with EGM*
