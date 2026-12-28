import { NextRequest, NextResponse } from 'next/server';
import { CONCEPT_MAP, CONCEPTS } from '@/data/concepts';
import { CONCEPT_RESOURCES } from '@/data/conceptResources';
import { evaluateInputGuardrails, sanitizeTutorAnswer } from '@/lib/aiGuardrails';
import { generateStructuredJson } from '@/lib/llmProvider';
import {
  buildTopicFallbackResources,
  isAllowlistedHttpsUrl,
  rankResourcesForPlan,
} from '@/lib/resourceRanker';
import type { ConceptResource } from '@/lib/types';
import { resourcesRecommendSchema } from '@/lib/validation';
import { z } from 'zod';

const aiResourcesOutSchema = z.object({
  resources: z
    .array(
      z.object({
        type: z.enum(['Book', 'Video', 'Paper', 'Docs', 'Interactive']),
        source: z.string().min(2).max(80),
        ref: z.string().min(3).max(120),
        focus: z.string().min(6).max(200),
        url: z.string().url().max(300),
      })
    )
    .max(5),
});

async function isUrlReachable(url: string, timeoutMs = 2500): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'Math2ML-ResourceCheck/1.0' },
    });
    if (res.ok) return true;
    if (res.status === 405 || res.status === 403) {
      const getRes = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'User-Agent': 'Math2ML-ResourceCheck/1.0', Range: 'bytes=0-256' },
      });
      return getRes.ok;
    }
    return false;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = resourcesRecommendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid resource request.' }, { status: 400 });
  }

  const { conceptId, topic, missedRoles, missedRootIds, mode, verifyLive } = parsed.data;
  const concept = conceptId ? CONCEPT_MAP[conceptId] : undefined;

  const pool: ConceptResource[] = [];
  const seenUrls = new Set<string>();

  const pushUnique = (item: ConceptResource) => {
    if (!item.url.startsWith('https://') || seenUrls.has(item.url)) return;
    seenUrls.add(item.url);
    pool.push(item);
  };

  // 1. Add gap-closing links from missed prerequisite roots first
  for (const rootId of missedRootIds) {
    const rootResources = CONCEPT_RESOURCES[rootId] ?? CONCEPT_MAP[rootId]?.resources ?? [];
    for (const r of rootResources.slice(0, 2)) {
      pushUnique({
        ...r,
        conceptRootId: rootId,
        tags: Array.from(new Set([...(r.tags ?? []), 'refresher'])),
      });
    }
  }

  // 2. Add curated verified resources for the active concept
  if (concept) {
    const curated = CONCEPT_RESOURCES[concept.id] ?? concept.resources ?? [];
    for (const r of curated) pushUnique(r);
  } else if (topic) {
    const guard = evaluateInputGuardrails(topic, 120);
    if (!guard.blocked) {
      // Match relevant core concepts for extra curated links
      const lower = guard.sanitizedText.toLowerCase();
      const matched = CONCEPTS.filter(
        (c) =>
          lower.includes(c.id.replace('-', ' ')) ||
          c.title.toLowerCase().split(/\s+/).some((w) => w.length >= 4 && lower.includes(w))
      ).slice(0, 2);
      for (const m of matched) {
        for (const r of (CONCEPT_RESOURCES[m.id] ?? []).slice(0, 2)) pushUnique(r);
      }
      for (const r of buildTopicFallbackResources(guard.sanitizedText)) pushUnique(r);

      // Optional live AI recommendation strictly filtered by domain allowlist + reachability check
      if (verifyLive) {
        const llmOut = await generateStructuredJson({
          systemPrompt: `Recommend up to 4 authoritative HTTPS learning URLs for the ML/Math topic.
Only use real, canonical pages from trusted domains (arxiv.org, pytorch.org, numpy.org, scikit-learn.org, d2l.ai, distill.pub, 3blue1brown.com, colah.github.io, jalammar.github.io, lilianweng.github.io, cs231n.github.io, en.wikipedia.org).
Return ONLY JSON: {"resources":[{"type":"Paper|Docs|Book|Video|Interactive","source":"...","ref":"...","focus":"...","url":"https://..."}]}`,
          userPrompt: `Topic: "${guard.sanitizedText}". Student missed roles: [${missedRoles.join(', ')}].`,
          schema: aiResourcesOutSchema,
          maxTokens: 700,
          timeoutMs: 7000,
        });

        if (llmOut.ok) {
          const allowlisted = llmOut.data.resources.filter((r) => isAllowlistedHttpsUrl(r.url));
          const checks = await Promise.all(
            allowlisted.map(async (r) => ({ r, ok: await isUrlReachable(r.url) }))
          );
          for (const { r, ok } of checks) {
            if (!ok) continue;
            pushUnique({
              type: r.type,
              source: sanitizeTutorAnswer(r.source),
              ref: sanitizeTutorAnswer(r.ref),
              focus: sanitizeTutorAnswer(r.focus),
              url: r.url,
              tags: r.type === 'Docs' ? ['code'] : r.type === 'Paper' ? ['paper'] : ['intuition'],
            });
          }
        }
      }
    }
  }

  const ranked = rankResourcesForPlan(pool, { missedRoles, missedRootIds, mode }).slice(0, 8);

  return NextResponse.json({
    resources: ranked,
    source: concept ? 'curated-ranked' : 'dynamic-ranked',
  });
}
