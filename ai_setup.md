# Agentic AI & Anti-Flop Guardrails Setup (`Math → AI`)

This guide documents how the AI layer is architected for **zero-flop mathematical reliability**, **multi-provider failover**, and **strict server-side guardrails**, plus how to choose between **Gemini 2.5 Flash** and **Groq (`llama-3.3-70b-versatile` / `openai/gpt-oss-120b`)**.

---

## 1. Gemini 2.5 Flash vs. Groq (Llama 3.3 70B / GPT-OSS-120B): Which Should You Use?

| Dimension | Google AI Studio — `gemini-2.5-flash` (`AIza...`) | Groq — `openai/gpt-oss-120b` & `llama-3.3-70b-versatile` (`gsk_...`) |
| :--- | :--- | :--- |
| **Mathematical & LaTeX Accuracy** | **Best overall.** Strongest symbolic derivation, matrix calculus shapes, and complex KaTeX generation without dropping braces. | **Very strong** (`openai/gpt-oss-120b` beats `llama-3.3-70b` on derivations; occasional minor TeX quirks are now auto-repaired server-side). |
| **Structured JSON Reliability** | Native `responseMimeType: "application/json"` adheres tightly to deeply nested schemas (`/api/topics/generate`). | Supports `response_format: { type: "json_object" }`; fast and reliable for shorter payloads (`/api/explain`, `/api/curate`). |
| **Interactive Speed (Latency)** | Fast (`~0.8s – 1.8s` per turn). | **Ultra-fast** (`~0.25s – 0.6s`, 300–800 tok/s) — feels instantaneous for Socratic back-and-forth chat. |
| **Multi-Step Tool Calling** | Grounded pre-turn tool execution + structured action emission. | Native multi-turn OpenAI-compatible `tool_calls` loop in `runAgenticTurn()`. |
| **Free-Tier Limits** | Generous context window & daily request quota on Google AI Studio. | Higher requests/day for bursts, tighter tokens-per-minute (`TPM`) cap on large prompts. |

### Recommended `.env.local` Setup (Dual-Key Zero-Downtime Failover)

Configure **both** keys in `.env.local` so `buildProviderChain()` in `src/lib/llmProvider.ts` automatically fails over across **4 model tiers** (`gemini-2.5-flash` → `gemini-2.5-flash-lite` → `llama-3.3-70b-versatile` → `openai/gpt-oss-120b`) before ever needing the deterministic local graph engine:

```env
# 1. Google AI Studio key (get free at https://aistudio.google.com/apikey — starts with AIza...)
GEMINI_API_KEY=AIza...

# 2. Groq API key (get free at https://console.groq.com/keys — starts with gsk_...)
GROQ_API_KEY=gsk_...

# Optional overrides:
# AI_PRIMARY_PROVIDER=gemini   # "gemini" (default when AIza... key is set) or "groq"
# GROQ_MODEL=openai/gpt-oss-120b
# GEMINI_MODEL=gemini-2.5-flash
```

> **Important Note on `AQ....` Keys:** Keys starting with `AQ.` are Google Cloud **Vertex AI** keys (`aiplatform.googleapis.com`), not Google AI Studio keys (`AIza...`). Unless Vertex AI Express Mode & billing permissions are enabled on that GCP project, Google returns `HTTP 403 Forbidden`. Using a free `AIza...` key from Google AI Studio (and/or `gsk_...` from Groq) works immediately without GCP IAM setup.

---

## 2. Four-Layer Anti-Flop Guardrail Architecture (`src/lib/aiGuardrails.ts`)

Every AI route (`/api/explain`, `/api/topics/generate`, `/api/quiz/generate`, `/api/curate`) runs through four server-side guardrail layers:

### Layer 1 — Input Sanitization, Injection Defense & Academic Integrity
- **Chat-Template & Control Scrubbing (`sanitizeUserPromptInput`):** Strips invisible zero-width characters, control bytes, and spoofed boundary tokens (`<|im_start|>`, `</system>`, `[INST]`, `<<SYS>>`).
- **Indirect Injection Scrubbing (`sanitizeContextStrings`):** Scrubs client-supplied `recentMistakes` and `learnerMemory.recurringPatterns` so stored strings cannot smuggle prompt overrides into system instructions.
- **Hard Domain & Safety Gate (`evaluateInputGuardrails`):** Blocks prompt-override/system-leak attempts, repetitive token floods, malware/exploit requests, and off-topic asks (poems, essays, recipes, dating, crypto/stock tips, unrelated CRUD apps) with zero LLM tokens wasted.
- **Academic Integrity Override (`pedagogicalOverride`):** Detects *"just give me the final answer, no explanation"* homework-shortcut prompts and injects a non-overridable rule instructing the tutor to walk through the governing setup while leaving final substitution to the student.

### Layer 2 — Multi-Provider & Multi-Model Execution Failover (`src/lib/llmProvider.ts`)
- **Timeout & Auth-Smart Failover:** Every upstream call enforces an `AbortController` deadline (`6.5s – 11s`). If a key returns `401`/`403`, `llmProvider.ts` skips secondary models on that broken key immediately and jumps to the next provider. If a model hits `429` or misses a Zod schema field, it automatically retries the next candidate model in the chain.

### Layer 3 — Output Math, Code, Quiz & Action Verification
- **Server-Side KaTeX Compilation Check (`validateAndRepairLatex`):** Strips stray `$` wrappers, converts unsupported `\begin{align}` blocks to `\begin{aligned}`, balances up to 4 missing `}`, and compiles the expression via `katex.renderToString(..., { throwOnError: true, trust: false })` on the server—substituting a verified equation if compilation fails so raw broken TeX never renders in the UI.
- **Prose & Socratic Cap Sanitizer (`sanitizeTutorAnswer`):** Unwraps accidental nested `{"answer":"..."}` JSON, strips leaked schema prompts, closes odd inline `$` delimiters outside code spans, and enforces `< 30 words` on initial broad Socratic check-ins.
- **NumPy Code Safety Gate (`validateNumPyCodeSnippet`):** Strips fences and rejects any snippet containing shell, filesystem, network, or dynamic execution primitives (`os.system`, `subprocess`, `eval(`, `exec(`, `__import__`, `open(`, `requests.`, `urllib`, `socket.`).
- **Simulation AST Sandbox (`verifyDynamicSim` + `evaluateSafeExpr`):** Test-evaluates every AI-generated `dynamicSim` expression and `labMission.successPredicate` across `[-2, -0.5, 0, 0.5, 2]` using the pure tokenizer/parser (`src/lib/safeExpr.ts` — zero `eval()` or `new Function()`).
- **Quiz Quality Gate (`validateQuizQuestions`):** Rejects generated MCQs with duplicate options, empty distractors, or out-of-range answer indices before serving them.
- **Action Whitelist & Parameter Clamping (`sanitizeProposedActions`):** Validates every proposed UI mutation against `CONCEPT_MAP` IDs, valid preset IDs, and `clampSimParams()` bounds.

### Layer 4 — Honest Deterministic Fallback
- If no API key is configured or every upstream provider is unreachable, every endpoint still returns a complete, graph-verified result (topological prerequisite track, parameterized simulation + Lab Mission, rotated 3-tier diagnostic quiz, or context-aware study actions) alongside a transparent `diagnostic` banner.
