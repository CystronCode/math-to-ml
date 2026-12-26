# Agentic AI Setup Guide (`Math → AI`)

This document explains how the AI layer is configured, how it behaves **agentically** with user context and guardrails, and how to tune it further.

---

## 1. API Key & Model Setup

Add your key to `.env.local`:

```env
GROQ_API_KEY=<your-groq-api-key>
```

- **Default model:** `llama-3.3-70b-versatile` (JSON mode enabled via `response_format: { type: 'json_object' }`).
- **Offline / Missing Key Fallback:** Every AI endpoint (`/api/explain`, `/api/topics/generate`, `/api/quiz/generate`) falls back gracefully to deterministic, context-aware local logic—so the app stays usable without a key.

---

## 2. The 3 AI Endpoints

| Endpoint | Role | Key Features |
| :--- | :--- | :--- |
| `POST /api/explain` | **Global Study Advisor** (`intent: 'advisor'`), **Concept Tutor** (`intent: 'tutor'`), and **Bridge Card Generator** (`intent: 'bridge_card'`) | Injects full `userContext`, `learnerMemory`, `simParams`, and `weakRoots`. Returns structured `{ answer, actions[], memoryHint }`. |
| `POST /api/topics/generate` | **Dynamic Topic Workspace Generator** | Checks Supabase `concepts` cache by slug first; generates full concept JSON (KaTeX, intuition/balanced/exam, NumPy code) and stores as `draft`. |
| `POST /api/quiz/generate` | **Adaptive 3-Tier Diagnostic Quiz** | Targets the student's `weakRoots`, `refreshConcepts`, and `recentMistakes` across 3 depths: *Intuition → Derivation → NumPy Code/Shape Bug*. |

---

## 3. Agentic Capabilities (Propose → Confirm → Undo)

The tutor does **not** mutate state silently. It returns strictly validated `actions[]` (checked by `tutorProposedActionSchema` in `src/lib/validation.ts`) that the student clicks to apply:

1. `apply_preset` — Switch the active 2D/3D simulation to a named scenario (e.g., *Overshooting / Divergence*).
2. `set_sim_params` — Set specific slider values (clamped safely to each parameter's `[min, max]`).
3. `flag_weak_root` — Add a prerequisite math root to the student's revision queue.
4. `jump_to_prereq` — Navigate directly to a prerequisite or recommended concept.
5. `open_bridge_card` — Open an outside-syllabus Math → ML Bridge Card.

Every simulation and weak-root action applied by the student supports **one-click Undo**.

---

## 4. User Context & Persistent Memory

Both the **Global Study Advisor** (`GlobalAdvisorDrawer.tsx`) and the **Per-Concept Tutor** (`AgenticTutorDrawer.tsx`) automatically pass:

- `userContext`: `year` / stage, `goal`, `solidConcepts`, `refreshConcepts`, `weakRoots`, `recentMistakes`, and `lastConceptId`.
- `learnerMemory`: `preferredDepth`, `analogyDomain`, `verbosity`, `mathComfort`, and `recurringPatterns` (editable and resettable by the user inside the **Memory** panel).
- **Conversation Persistence:** Saved per thread (`global-advisor` and each `conceptId`) via `src/lib/tutorStorage.ts` (up to 40 messages per thread, with a **Clear** button).

---

## 5. Safety & Anti-Misuse Guardrails

Enforced **server-side** before any LLM call:

1. **Prompt-Injection Blocking:** Rejects attempts to override instructions, reveal system prompts, or bypass safety rules (`checkGuardrails` in `src/app/api/explain/route.ts`).
2. **Domain Scope Enforcement:** Refuses off-topic requests (poems, essays, recipes, dating, crypto/stock tips, hacking/malware) and redirects back to math applied in AI/ML.
3. **Rate Limiting:** Per-user (`18 req/min`) and per-guest IP (`10 req/min`) sliding-window throttling.
4. **Schema Validation & Safe Math:** All requests, model JSON actions, and parameterized simulation expressions are validated strictly with Zod and `evaluateSafeExpr()` (no `eval()` or `new Function()`).

---

## 6. How to Make It Even More Agentic Next

1. **Switch to Server-Synced Chat Threads:** Store `tutor_messages` in Supabase keyed by `(user_id, thread_id)` so conversations sync across devices like Gemini.
2. **Multi-Step Study Plan Tool:** Add a `create_study_plan` action that writes a 5-day SM-2 schedule into `public.review_schedule`.
3. **In-Browser Code Verification:** Integrate **Pyodide (WASM NumPy)** so the tutor can propose a snippet, run it client-side, and explain real shape-mismatch tracebacks.
