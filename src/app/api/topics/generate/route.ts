import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { slugifyTopic } from '@/lib/curriculum';
import { getVerifiedServerUser } from '@/lib/supabase/server';
import type { Concept } from '@/lib/types';

const generateTopicSchema = z.object({
  topic: z.string().trim().min(2).max(120),
});

function isBlockedTopic(topic: string): boolean {
  return /(ignore\s+previous|system\s+prompt|jailbreak|malware|exploit|hack|recipe|horoscope|dating)/i.test(
    topic
  );
}

function buildFallbackConcept(topic: string, slug: string): Concept {
  return {
    id: slug,
    sem: 4,
    col: 3,
    track: 'Dynamic · Math → AI',
    domain: 'ML & Deep Learning',
    category: 'AI & ML',
    title: topic,
    summary: `How ${topic} connects core undergraduate mathematics to modern machine learning pipelines.`,
    whereUsed: `Applied inside modern ML workflows whenever ${topic.toLowerCase()} improves representation, stability, or optimization.`,
    whyUsed: `Without ${topic.toLowerCase()}, models risk miscalibrated predictions, slow convergence, or fragile generalization.`,
    prereqs: ['matrices', 'grad-descent'],
    vizType: 'gd',
    coreConcepts: [
      {
        title: 'Mathematical Core',
        desc: `${topic} structures inputs and parameters so updates remain predictable and differentiable.`,
      },
      {
        title: 'Shape & Scaling Check',
        desc: 'Verify input/output dimensions and numerical conditioning before deploying in training.',
      },
    ],
    mathLatex: String.raw`f(x; \theta) = \arg\min_{\theta} \; \mathcal{L}(x, \theta)`,
    mlLatex: String.raw`\theta_{t+1} = \theta_t - \eta \nabla_\theta \mathcal{L}(x, \theta_t)`,
    explanations: {
      intuition: `${topic} bridges raw mathematical structure with practical ML behavior—giving models a reliable rule for transforming signals into decisions.`,
      balanced: `In practice, ${topic} is implemented as a vectorized sequence of tensor operations. Check its prerequisites (Matrices and Gradient Descent) if any notation feels unfamiliar.`,
      exam: `Write down the governing objective for ${topic}, state its boundary conditions, and verify that gradients propagate cleanly without vanishing or exploding.`,
    },
    code: `import numpy as np\n\n# Minimal vectorized sketch for ${topic}\nx = np.random.randn(16, 4)\nw = np.random.randn(4, 1)\ny = x @ w\nprint("Output shape:", y.shape)`,
    codeNotes: `Replace the random weights with the exact parameterization for ${topic} once you connect a live API key.`,
    resources: [],
  };
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = generateTopicSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a topic between 2 and 120 characters.' }, { status: 400 });
  }

  const topic = parsed.data.topic;
  if (isBlockedTopic(topic)) {
    return NextResponse.json(
      { error: 'Only mathematics and AI/ML topics can generate a workspace.' },
      { status: 400 }
    );
  }

  const slug = slugifyTopic(topic);
  if (!slug) {
    return NextResponse.json({ error: 'Topic must contain alphanumeric characters.' }, { status: 400 });
  }

  const { supabase, user } = await getVerifiedServerUser();

  // Check cached row in Supabase first
  if (supabase) {
    const { data: existing } = await supabase
      .from('concepts')
      .select('id, source, status, created_by, sem, domain, title, summary, payload, updated_at')
      .eq('id', slug)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ concept: existing, cached: true });
    }
  }

  const concept = buildFallbackConcept(topic, slug);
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
          temperature: 0.25,
          max_tokens: 1500,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Return ONLY valid JSON with keys: title, summary, whereUsed, whyUsed, mathLatex, mlLatex, intuition, balanced, exam, code, codeNotes. Strict scope: math applied in AI/ML.',
            },
            { role: 'user', content: `Create a concise Math-to-ML lesson for: ${topic}` },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const raw = data.choices?.[0]?.message?.content ?? '{}';
        const j = JSON.parse(raw) as Record<string, unknown>;
        if (typeof j.summary === 'string') concept.summary = j.summary.slice(0, 500);
        if (typeof j.whereUsed === 'string') concept.whereUsed = j.whereUsed.slice(0, 400);
        if (typeof j.whyUsed === 'string') concept.whyUsed = j.whyUsed.slice(0, 400);
        if (typeof j.mathLatex === 'string') concept.mathLatex = j.mathLatex.slice(0, 220);
        if (typeof j.mlLatex === 'string') concept.mlLatex = j.mlLatex.slice(0, 220);
        if (typeof j.intuition === 'string') concept.explanations.intuition = j.intuition;
        if (typeof j.balanced === 'string') concept.explanations.balanced = j.balanced;
        if (typeof j.exam === 'string') concept.explanations.exam = j.exam;
        if (typeof j.code === 'string') concept.code = j.code;
        if (typeof j.codeNotes === 'string') concept.codeNotes = j.codeNotes;
      }
    } catch {
      // Gracefully keep deterministic fallback concept
    }
  }

  // Persist draft in Supabase if user is authenticated
  if (supabase && user) {
    await supabase.from('concepts').upsert(
      {
        id: slug,
        source: 'ai_generated',
        status: 'draft',
        created_by: user.id,
        sem: concept.sem,
        domain: concept.domain,
        title: concept.title,
        summary: concept.summary,
        payload: concept,
      },
      { onConflict: 'id' }
    );
  }

  return NextResponse.json({ concept, cached: false, slug });
}
