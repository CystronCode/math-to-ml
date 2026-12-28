import type { ZodType } from 'zod';
import { AGENT_TOOLS_SCHEMA, executeAgentTool } from '@/lib/agentTools';
import { sanitizeContextStrings, sanitizeTutorAnswer } from '@/lib/aiGuardrails';
import type { AIProviderKind, UserLearningContext } from '@/lib/types';

export interface ProviderEndpointCandidate {
  provider: Exclude<AIProviderKind, 'none'>;
  apiKey: string;
  model: string;
  configWarning: string | null;
}

export interface ProviderDetection {
  provider: AIProviderKind;
  apiKey: string | null;
  model: string;
  configWarning: string | null;
  fallbackCount: number;
}

/**
 * Builds an ordered multi-provider failover chain so if the primary model hits
 * a rate limit (429), key restriction (403), or malformed JSON flop, the server
 * automatically tries the next configured model/provider before local fallback.
 *
 * Priority by default:
 *   1. Google AI Studio Gemini 2.5 Flash (AIza...) -> Gemini 2.5 Flash-Lite
 *   2. Groq Llama 3.3 70B Versatile -> Groq OpenAI GPT-OSS-120B (or custom GROQ_MODEL)
 *   3. Vertex Express Gemini 2.5 Flash (AQ....)
 * Override primary via AI_PRIMARY_PROVIDER=groq|gemini
 */
export function buildProviderChain(env: NodeJS.ProcessEnv = process.env): ProviderEndpointCandidate[] {
  const chain: ProviderEndpointCandidate[] = [];
  const groqKey = env.GROQ_API_KEY?.trim();
  const geminiKey = env.GEMINI_API_KEY?.trim();
  const preferGroqFirst = env.AI_PRIMARY_PROVIDER?.trim().toLowerCase() === 'groq';

  const pushGroqCandidates = () => {
    if (!groqKey) return;
    const customGroqModel = env.GROQ_MODEL?.trim();
    const primaryGroq = customGroqModel || 'llama-3.3-70b-versatile';
    const secondaryGroq =
      primaryGroq === 'openai/gpt-oss-120b'
        ? 'llama-3.3-70b-versatile'
        : 'openai/gpt-oss-120b';
    chain.push({
      provider: 'groq',
      apiKey: groqKey,
      model: primaryGroq,
      configWarning: null,
    });
    chain.push({
      provider: 'groq',
      apiKey: groqKey,
      model: secondaryGroq,
      configWarning: null,
    });
  };

  const pushGeminiCandidates = () => {
    if (!geminiKey) return;
    const customGeminiModel = env.GEMINI_MODEL?.trim();
    if (geminiKey.startsWith('AIza')) {
      const primaryGem = customGeminiModel || 'gemini-2.5-flash';
      chain.push({
        provider: 'gemini_studio',
        apiKey: geminiKey,
        model: primaryGem,
        configWarning: null,
      });
      if (primaryGem !== 'gemini-2.5-flash-lite') {
        chain.push({
          provider: 'gemini_studio',
          apiKey: geminiKey,
          model: 'gemini-2.5-flash-lite',
          configWarning: null,
        });
      }
      return;
    }
    if (geminiKey.startsWith('AQ.')) {
      chain.push({
        provider: 'vertex_express',
        apiKey: geminiKey,
        model: customGeminiModel || 'gemini-2.5-flash',
        configWarning: null,
      });
      return;
    }
    chain.push({
      provider: 'gemini_studio',
      apiKey: geminiKey,
      model: customGeminiModel || 'gemini-2.5-flash',
      configWarning:
        'GEMINI_API_KEY does not match standard Google AI Studio (AIza...) or Vertex Express (AQ....) formats.',
    });
  };

  if (preferGroqFirst || (!geminiKey?.startsWith('AIza') && groqKey)) {
    pushGroqCandidates();
    pushGeminiCandidates();
  } else {
    pushGeminiCandidates();
    pushGroqCandidates();
  }

  return chain;
}

export function detectConfiguredProvider(env: NodeJS.ProcessEnv = process.env): ProviderDetection {
  const chain = buildProviderChain(env);
  if (chain.length === 0) {
    return {
      provider: 'none',
      apiKey: null,
      model: 'local-deterministic-graph',
      configWarning: null,
      fallbackCount: 0,
    };
  }
  return {
    provider: chain[0].provider,
    apiKey: chain[0].apiKey,
    model: chain[0].model,
    configWarning: chain[0].configWarning,
    fallbackCount: Math.max(0, chain.length - 1),
  };
}

function tryParseJsonObjectWithLatexRepair(raw: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    // Repair unescaped LaTeX backslashes inside JSON strings (e.g. \partial, \sum, \sigma, \lambda, \nabla)
    const repaired = raw
      .replace(/\\n(abla|eq\b|ot\b|eg\b|orm\b|u\b|atural)/g, '\\\\n$1')
      .replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
    try {
      const parsed = JSON.parse(repaired);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
    return null;
  }
}

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const direct = tryParseJsonObjectWithLatexRepair(cleaned);
  if (direct) return direct;

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    return tryParseJsonObjectWithLatexRepair(cleaned.slice(start, end + 1));
  }
  return null;
}

function formatHttpDiagnostic(provider: AIProviderKind, model: string, status: number): string {
  if (provider === 'vertex_express' && (status === 401 || status === 403)) {
    return 'Vertex AI key (AQ....) returned HTTP 403 Forbidden. Enable Vertex AI Express Mode on that Google Cloud project, or set GEMINI_API_KEY to a Google AI Studio key (AIza...) or GROQ_API_KEY in .env.local.';
  }
  if (provider === 'gemini_studio' && (status === 400 || status === 401 || status === 403)) {
    return `Google AI Studio (${model}) returned HTTP ${status}. Verify GEMINI_API_KEY (AIza...) in .env.local.`;
  }
  if (provider === 'groq' && (status === 401 || status === 403)) {
    return `Groq (${model}) returned HTTP ${status}. Verify GROQ_API_KEY in .env.local.`;
  }
  if (status === 429) {
    return `${provider} (${model}) hit rate limit (HTTP 429). Serving graph-verified local result.`;
  }
  return `${provider} (${model}) returned HTTP ${status}. Serving graph-verified local result.`;
}

function geminiEndpointFor(cand: ProviderEndpointCandidate): string {
  if (cand.provider === 'vertex_express') {
    return `https://aiplatform.googleapis.com/v1beta1/publishers/google/models/${cand.model}:generateContent?key=${encodeURIComponent(cand.apiKey)}`;
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${cand.model}:generateContent?key=${encodeURIComponent(cand.apiKey)}`;
}

async function callSingleCandidateJson(
  cand: ProviderEndpointCandidate,
  opts: {
    systemPrompt: string;
    userPrompt: string;
    maxTokens?: number;
    timeoutMs?: number;
  }
): Promise<
  | { ok: true; obj: Record<string, unknown>; provider: AIProviderKind; model: string }
  | { ok: false; diagnostic: string; provider: AIProviderKind; status?: number }
> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 8500);

  try {
    if (cand.provider === 'groq') {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cand.apiKey}`,
        },
        body: JSON.stringify({
          model: cand.model,
          temperature: 0.2,
          max_tokens: opts.maxTokens ?? 950,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: opts.systemPrompt },
            { role: 'user', content: opts.userPrompt },
          ],
        }),
      });
      if (!res.ok) {
        return {
          ok: false,
          provider: cand.provider,
          status: res.status,
          diagnostic: formatHttpDiagnostic(cand.provider, cand.model, res.status),
        };
      }
      const payload = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const obj = extractJsonObject(payload.choices?.[0]?.message?.content ?? '');
      if (!obj) {
        return {
          ok: false,
          provider: cand.provider,
          diagnostic: `${cand.model} returned malformed JSON.`,
        };
      }
      return { ok: true, obj, provider: cand.provider, model: cand.model };
    }

    const isGemini25 = cand.model.includes('gemini-2.5');
    const res = await fetch(geminiEndpointFor(cand), {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: opts.userPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: opts.maxTokens ?? 1200,
          responseMimeType: 'application/json',
          ...(isGemini25 ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      }),
    });

    if (!res.ok) {
      return {
        ok: false,
        provider: cand.provider,
        status: res.status,
        diagnostic: formatHttpDiagnostic(cand.provider, cand.model, res.status),
      };
    }

    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    };
    const parts = payload.candidates?.[0]?.content?.parts ?? [];
    const rawText = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text ?? '')
      .join('');
    const obj = extractJsonObject(rawText);
    if (!obj) {
      return {
        ok: false,
        provider: cand.provider,
        diagnostic: `${cand.model} returned non-JSON output.`,
      };
    }
    return { ok: true, obj, provider: cand.provider, model: cand.model };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      provider: cand.provider,
      diagnostic: timedOut
        ? `${cand.provider} (${cand.model}) timed out.`
        : `Could not reach ${cand.provider} (${cand.model}).`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function callRawJsonCompletion(opts: {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<
  | { ok: true; obj: Record<string, unknown>; provider: AIProviderKind; model: string }
  | { ok: false; diagnostic: string; provider: AIProviderKind }
> {
  const chain = buildProviderChain();
  if (chain.length === 0) {
    return {
      ok: false,
      provider: 'none',
      diagnostic: 'No GROQ_API_KEY or GEMINI_API_KEY configured; using deterministic graph engine.',
    };
  }

  let lastFailure: { diagnostic: string; provider: AIProviderKind } = {
    diagnostic: 'All configured AI providers failed.',
    provider: chain[0].provider,
  };

  const skipAuthFailedKey = new Set<string>();

  for (const cand of chain) {
    // Do not retry a second model on the exact same API key if the key itself returned 401/403
    if (skipAuthFailedKey.has(`${cand.provider}:${cand.apiKey}`)) continue;

    const attempt = await callSingleCandidateJson(cand, opts);
    if (attempt.ok) return attempt;

    if (attempt.status === 401 || attempt.status === 403) {
      skipAuthFailedKey.add(`${cand.provider}:${cand.apiKey}`);
    }
    lastFailure = { diagnostic: attempt.diagnostic, provider: attempt.provider };
  }

  return { ok: false, ...lastFailure };
}

export async function generateStructuredJson<T>(opts: {
  systemPrompt: string;
  userPrompt: string;
  schema: ZodType<T>;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<
  | { ok: true; data: T; provider: AIProviderKind; model: string }
  | { ok: false; diagnostic: string; provider: AIProviderKind }
> {
  const chain = buildProviderChain();
  if (chain.length === 0) {
    return {
      ok: false,
      provider: 'none',
      diagnostic: 'No GROQ_API_KEY or GEMINI_API_KEY configured; using deterministic graph engine.',
    };
  }

  let lastDiagnostic = 'Model output failed schema check.';
  let lastProvider: AIProviderKind = chain[0].provider;
  const skipAuthFailedKey = new Set<string>();

  for (const cand of chain) {
    if (skipAuthFailedKey.has(`${cand.provider}:${cand.apiKey}`)) continue;

    const raw = await callSingleCandidateJson(cand, opts);
    if (!raw.ok) {
      if (raw.status === 401 || raw.status === 403) {
        skipAuthFailedKey.add(`${cand.provider}:${cand.apiKey}`);
      }
      lastDiagnostic = raw.diagnostic;
      lastProvider = raw.provider;
      continue;
    }

    const parsed = opts.schema.safeParse(raw.obj);
    if (parsed.success) {
      return { ok: true, data: parsed.data, provider: raw.provider, model: raw.model };
    }

    // Schema mismatch on first model -> automatically fail over to next candidate in chain!
    lastDiagnostic = `${cand.model} output missed schema field (${parsed.error.issues[0]?.path.join('.') || 'root'}); failed over cleanly.`;
    lastProvider = raw.provider;
  }

  return { ok: false, diagnostic: lastDiagnostic, provider: lastProvider };
}

export async function runAgenticTurn(opts: {
  systemPrompt: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  question: string;
  activeConceptId?: string;
  userContext?: Omit<UserLearningContext, 'year'> & { year?: number };
  timeoutMs?: number;
}): Promise<
  | {
      ok: true;
      answer: string;
      rawActions: unknown;
      rawQuickReplies: unknown;
      memoryHint: string | null;
      toolTrace: string[];
      provider: AIProviderKind;
      model: string;
    }
  | {
      ok: false;
      diagnostic: string;
      toolTrace: string[];
      provider: AIProviderKind;
    }
> {
  const chain = buildProviderChain();
  const toolTrace: string[] = [];

  // Scrub userContext strings to prevent indirect prompt injection
  const safeContext = opts.userContext
    ? {
        ...opts.userContext,
        recentMistakes: sanitizeContextStrings(opts.userContext.recentMistakes, 4, 140),
      }
    : undefined;

  const stateRes = executeAgentTool('get_student_state', {}, safeContext);
  toolTrace.push(stateRes.summary);

  let groundedFacts = `Student state: ${JSON.stringify(stateRes.output)}`;

  if (opts.activeConceptId) {
    const linRes = executeAgentTool('get_concept_lineage', { conceptId: opts.activeConceptId });
    toolTrace.push(linRes.summary);
    groundedFacts += `\nActive concept lineage: ${JSON.stringify(linRes.output)}`;
  } else {
    const searchRes = executeAgentTool('search_curriculum', { query: opts.question.slice(0, 48) });
    toolTrace.push(searchRes.summary);
    groundedFacts += `\nCurriculum search matches: ${JSON.stringify(searchRes.output)}`;
  }

  if (chain.length === 0) {
    return {
      ok: false,
      provider: 'none',
      toolTrace,
      diagnostic: 'No live API key configured; using local context-aware study engine.',
    };
  }

  const primary = chain[0];

  // Native multi-step tool loop when Groq is primary
  if (primary.provider === 'groq') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 9000);
    try {
      const messages: Array<Record<string, unknown>> = [
        { role: 'system', content: `${opts.systemPrompt}\n\nGrounded context:\n${groundedFacts}` },
        ...opts.history.slice(-6).map((m) => ({
          role: m.role,
          content: m.content.slice(0, 600),
        })),
        { role: 'user', content: opts.question },
      ];

      for (let step = 0; step < 3; step++) {
        const isLastStep = step === 2;
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${primary.apiKey}`,
          },
          body: JSON.stringify({
            model: primary.model,
            temperature: 0.2,
            max_tokens: 800,
            ...(isLastStep
              ? { response_format: { type: 'json_object' } }
              : { tools: AGENT_TOOLS_SCHEMA, tool_choice: 'auto' }),
            messages,
          }),
        });

        if (!res.ok) break; // Break out to multi-provider JSON failover chain below!

        const payload = (await res.json()) as {
          choices?: Array<{
            message?: {
              content?: string | null;
              tool_calls?: Array<{
                id: string;
                function: { name: string; arguments: string };
              }>;
            };
          }>;
        };

        const msg = payload.choices?.[0]?.message;
        if (msg?.tool_calls && msg.tool_calls.length > 0 && !isLastStep) {
          messages.push(msg as unknown as Record<string, unknown>);
          for (const tc of msg.tool_calls.slice(0, 3)) {
            let parsedArgs: Record<string, unknown> = {};
            try {
              parsedArgs = JSON.parse(tc.function.arguments || '{}') as Record<string, unknown>;
            } catch {
              parsedArgs = {};
            }
            const out = executeAgentTool(tc.function.name, parsedArgs, safeContext);
            toolTrace.push(out.summary);
            messages.push({
              role: 'tool',
              tool_call_id: tc.id,
              content: JSON.stringify(out.output),
            });
          }
          continue;
        }

        const rawContent = msg?.content?.trim() ?? '';
        const obj = extractJsonObject(rawContent);
        const answer = sanitizeTutorAnswer(
          typeof obj?.answer === 'string' && obj.answer.trim()
            ? obj.answer
            : rawContent
        );
        const memoryHint =
          typeof obj?.memoryHint === 'string' && obj.memoryHint.trim()
            ? obj.memoryHint.trim().slice(0, 100)
            : null;
        return {
          ok: true,
          answer,
          rawActions: obj?.actions,
          rawQuickReplies: obj?.quickReplies,
          memoryHint,
          toolTrace,
          provider: primary.provider,
          model: primary.model,
        };
      }
    } catch {
      // Fall through cleanly to full multi-provider failover chain below
    } finally {
      clearTimeout(timer);
    }
  }

  // Multi-provider JSON failover synthesis (handles Gemini 2.5 Flash -> Flash-Lite -> Groq failover!)
  const historyTranscript = opts.history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content.slice(0, 500)}`)
    .join('\n');

  const jsonOut = await callRawJsonCompletion({
    systemPrompt: `${opts.systemPrompt}\n\nGrounded tool observations:\n${groundedFacts}`,
    userPrompt: `${historyTranscript ? `Conversation history:\n${historyTranscript}\n\n` : ''}Student question: ${opts.question}`,
    maxTokens: 850,
    timeoutMs: opts.timeoutMs ?? 8500,
  });

  if (!jsonOut.ok) {
    return {
      ok: false,
      provider: jsonOut.provider,
      toolTrace,
      diagnostic: jsonOut.diagnostic,
    };
  }

  const answer = sanitizeTutorAnswer(
    typeof jsonOut.obj.answer === 'string' && jsonOut.obj.answer.trim()
      ? jsonOut.obj.answer
      : ''
  );
  const memoryHint =
    typeof jsonOut.obj.memoryHint === 'string' && jsonOut.obj.memoryHint.trim()
      ? jsonOut.obj.memoryHint.trim().slice(0, 100)
      : null;

  return {
    ok: true,
    answer,
    rawActions: jsonOut.obj.actions,
    rawQuickReplies: jsonOut.obj.quickReplies,
    memoryHint,
    toolTrace,
    provider: jsonOut.provider,
    model: jsonOut.model,
  };
}
