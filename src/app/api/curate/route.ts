import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { buildCuratedTrack, matchConceptsFromGoalText } from '@/lib/curationEngine';
import { evaluateInputGuardrails } from '@/lib/aiGuardrails';
import { generateStructuredJson } from '@/lib/llmProvider';
import { curateRequestSchema } from '@/lib/validation';
import type { MasteryBelief, MasteryStatus } from '@/lib/types';

const llmGoalExtractionSchema = z.object({
  goalTitle: z.string().min(4).max(120),
  targetIds: z.array(z.string().min(2).max(64)).min(1).max(4),
  customTopics: z.array(z.string().min(2).max(80)).max(2).optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = curateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid curation request.' },
      { status: 400 }
    );
  }

  const { goalText: rawGoal, persona, masteryProbabilities, solidConceptIds, weakRootIds } =
    parsed.data;
  const guard = evaluateInputGuardrails(rawGoal, 200);
  if (guard.blocked) {
    return NextResponse.json(
      { error: guard.reason ?? 'Enter a mathematics, machine learning, or deep learning study goal.' },
      { status: 400 }
    );
  }
  const goalText = guard.sanitizedText;

  // Reconstruct beliefs & solid flags for topological pruning
  const beliefs: Record<string, MasteryBelief> = {};
  for (const [cid, prob] of Object.entries(masteryProbabilities ?? {})) {
    const clamped = Math.min(0.98, Math.max(0.02, prob));
    beliefs[cid] = {
      conceptId: cid,
      alpha: Number((clamped * 10).toFixed(2)),
      beta: Number(((1 - clamped) * 10).toFixed(2)),
      updatedAt: new Date().toISOString(),
    };
  }
  for (const wid of weakRootIds ?? []) {
    if (!beliefs[wid]) {
      beliefs[wid] = { conceptId: wid, alpha: 1.5, beta: 4.5, updatedAt: new Date().toISOString() };
    }
  }

  const progress: Record<string, MasteryStatus> = {};
  for (const sid of solidConceptIds ?? []) {
    progress[sid] = 'solid';
  }

  const catalogList = CONCEPTS.map((c) => `${c.id} (${c.title}, Sem ${c.sem})`).join(', ');
  const llmOut = await generateStructuredJson({
    systemPrompt: `You extract target syllabus concepts from a student's Math-to-ML study goal.
Available core concept IDs: ${catalogList}.
Return ONLY valid JSON:
{
  "goalTitle": "Clean 4-10 word title for the student's study track",
  "targetIds": ["1 to 3 matching IDs from the available list"],
  "customTopics": ["0 to 1 outside-syllabus math/ML topic name ONLY if the user explicitly asked for a topic not in the core list, e.g. Kalman Filter, LoRA, Fourier Transform"]
}`,
    userPrompt: `Student study goal: "${goalText}" (Persona: ${persona})`,
    schema: llmGoalExtractionSchema,
    maxTokens: 350,
    timeoutMs: 6500,
  });

  let goalTitle = goalText;
  let targetIds: string[] = [];
  let customTopics: string[] = [];
  let fallbackUsed = false;
  let diagnostic: string | null = null;

  if (llmOut.ok) {
    const validIds = llmOut.data.targetIds.filter((id) => Boolean(CONCEPT_MAP[id]));
    if (validIds.length > 0) {
      goalTitle = llmOut.data.goalTitle;
      targetIds = validIds;
      customTopics = llmOut.data.customTopics ?? [];
    }
  } else {
    fallbackUsed = true;
    diagnostic = llmOut.provider !== 'none' ? llmOut.diagnostic : null;
  }

  if (targetIds.length === 0) {
    const matched = matchConceptsFromGoalText(goalText);
    targetIds = matched.targetIds;
    customTopics = matched.customTopics;
  }

  const track = buildCuratedTrack({
    goalTitle,
    targetIds,
    customTopics,
    beliefs,
    progress,
    persona,
  });

  return NextResponse.json({
    track,
    provider: llmOut.provider,
    fallbackUsed,
    diagnostic,
  });
}
