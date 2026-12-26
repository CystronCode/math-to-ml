import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CONCEPT_MAP, CONCEPTS, getQuizForConcept } from '@/data/concepts';

const quizReqSchema = z.object({
  conceptId: z.string().trim().min(1).max(64).optional(),
  weakRoots: z.array(z.string().max(64)).max(8).default([]),
  refreshConcepts: z.array(z.string().max(64)).max(8).default([]),
  recentMistakes: z.array(z.string().max(180)).max(6).default([]),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = quizReqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid quiz request.' }, { status: 400 });
  }

  const { conceptId, weakRoots, refreshConcepts, recentMistakes } = parsed.data;
  const targetId = conceptId || weakRoots[0] || refreshConcepts[0] || CONCEPTS[0].id;
  const target = CONCEPT_MAP[targetId] ?? CONCEPTS[0];

  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (apiKey) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b',
          temperature: 0.35,
          max_tokens: 1500,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Generate 3 Math-to-ML diagnostic MCQs at increasing depth (1: intuition, 2: derivation/invariant, 3: NumPy shape/code bug). Return ONLY JSON: {"questions":[{"q":"...","opts":["A","B","C","D"],"ans":0,"explain":"...","depth":"intuition|derivation|code_debug"}]}',
            },
            {
              role: 'user',
              content: `Target concept: ${target.title} (${target.mlLatex}). Weak roots: [${weakRoots.join(', ')}]. Mistakes: [${recentMistakes.join('; ')}].`,
            },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const parsedJson = JSON.parse(data.choices?.[0]?.message?.content ?? '{}') as {
          questions?: Array<{ q: string; opts: string[]; ans: number; explain: string; depth?: string }>;
        };
        if (Array.isArray(parsedJson.questions) && parsedJson.questions.length > 0) {
          return NextResponse.json({
            conceptId: target.id,
            conceptTitle: target.title,
            questions: parsedJson.questions.slice(0, 3).map((q) => ({
              ...q,
              rootId: target.id,
            })),
            source: 'ai',
          });
        }
      }
    } catch {
      // Fall back to curated concept questions
    }
  }

  return NextResponse.json({
    conceptId: target.id,
    conceptTitle: target.title,
    questions: getQuizForConcept(target).slice(0, 3),
    source: 'curated',
  });
}
