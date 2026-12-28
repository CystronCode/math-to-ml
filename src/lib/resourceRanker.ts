import type { ConceptResource, ExplanationMode, QuizRole, ResourceTag } from '@/lib/types';

/** Authoritative HTTPS educational domains permitted for dynamic resource recommendations */
export const ALLOWED_RESOURCE_DOMAINS = new Set<string>([
  'arxiv.org',
  'pytorch.org',
  'numpy.org',
  'scipy.org',
  'scikit-learn.org',
  'distill.pub',
  '3blue1brown.com',
  'www.3blue1brown.com',
  'd2l.ai',
  'web.stanford.edu',
  'cs231n.github.io',
  'cs229.stanford.edu',
  'ocw.mit.edu',
  'math.mit.edu',
  'www.khanacademy.org',
  'khanacademy.org',
  'www.youtube.com',
  'youtube.com',
  'youtu.be',
  'en.wikipedia.org',
  'jalammar.github.io',
  'mml-book.github.io',
  'www.deeplearningbook.org',
  'christophm.github.io',
  'fairmlbook.org',
  'fairlearn.org',
  'spinningup.openai.com',
  'incompleteideas.net',
  'huggingface.co',
  'developers.google.com',
  'setosa.io',
  'seeing-theory.brown.edu',
  'www.math.uwaterloo.ca',
  'math.uwaterloo.ca',
  'colah.github.io',
  'lilianweng.github.io',
  'karpathy.github.io',
  'stats.stackexchange.com',
  'docs.scipy.org',
  'poloclub.github.io',
  'pair.withgoogle.com',
  'shap.readthedocs.io',
  'captum.ai',
]);

export function isAllowlistedHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_RESOURCE_DOMAINS.has(host) || host.endsWith('.stanford.edu') || host.endsWith('.mit.edu');
  } catch {
    return false;
  }
}

function desiredTagsForState(missedRoles: QuizRole[], mode: ExplanationMode): ResourceTag[] {
  const tags = new Set<ResourceTag>();
  if (missedRoles.includes('refresher')) {
    tags.add('refresher');
    tags.add('intuition');
    tags.add('interactive');
  }
  if (missedRoles.includes('intuition') || mode === 'intuition') {
    tags.add('intuition');
    tags.add('interactive');
  }
  if (missedRoles.includes('core')) {
    tags.add('interactive');
    tags.add('derivation');
  }
  if (missedRoles.includes('applied')) {
    tags.add('code');
  }
  if (missedRoles.includes('mastery') || mode === 'exam') {
    tags.add('derivation');
    tags.add('paper');
  }
  return Array.from(tags);
}

/**
 * Ranks resources dynamically so gap-closing links appear first for each student.
 */
export function rankResourcesForPlan(
  resources: ConceptResource[],
  opts: {
    missedRoles?: QuizRole[];
    missedRootIds?: string[];
    mode?: ExplanationMode;
  } = {}
): ConceptResource[] {
  const { missedRoles = [], missedRootIds = [], mode = 'balanced' } = opts;
  const targetTags = new Set(desiredTagsForState(missedRoles, mode));
  const rootSet = new Set(missedRootIds);

  return resources
    .filter((r) => {
      try {
        return new URL(r.url).protocol === 'https:';
      } catch {
        return false;
      }
    })
    .map((r, index) => {
      let score = 0;
      if (r.conceptRootId && rootSet.has(r.conceptRootId)) score += 6;
      for (const tag of r.tags ?? []) {
        if (targetTags.has(tag)) score += 3;
      }
      if (missedRoles.includes('applied') && r.type === 'Docs') score += 4;
      if (
        (missedRoles.includes('refresher') || missedRoles.includes('intuition')) &&
        (r.type === 'Interactive' || r.type === 'Video')
      ) {
        score += 4;
      }
      if (mode === 'exam' && (r.type === 'Paper' || r.type === 'Book')) score += 3;
      // Preserve gentle type diversity tie-breaker using original order
      return { r, score, index };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((x) => x.r);
}

/**
 * Picks focused resources tailored for a specific studio workspace tab so learners
 * get immediate access without switching tabs:
 * - 'visual': Interactive sims, visual explainers, intuition videos, and refresher roots (Tab 1)
 * - 'code': Docs, NumPy/PyTorch/SciPy APIs, and implementation chapters (Tab 2)
 * - 'theory': Proofs, textbooks, and arXiv papers (Tab 3 filter)
 */
export function filterResourcesForSection(
  resources: ConceptResource[],
  section: 'all' | 'visual' | 'code' | 'theory'
): ConceptResource[] {
  if (section === 'all') return resources;
  if (section === 'visual') {
    const matched = resources.filter(
      (r) =>
        r.type === 'Interactive' ||
        r.type === 'Video' ||
        r.tags?.includes('interactive') ||
        r.tags?.includes('intuition') ||
        r.tags?.includes('refresher')
    );
    return matched.length > 0 ? matched : resources.slice(0, 4);
  }
  if (section === 'code') {
    const matched = resources.filter(
      (r) => r.type === 'Docs' || r.tags?.includes('code')
    );
    return matched.length > 0 ? matched : resources.slice(0, 4);
  }
  const matched = resources.filter(
    (r) =>
      r.type === 'Paper' ||
      r.type === 'Book' ||
      r.tags?.includes('derivation') ||
      r.tags?.includes('paper')
  );
  return matched.length > 0 ? matched : resources.slice(0, 4);
}

/**
 * Builds reliable, verified canonical HTTPS resources for arbitrary outside-syllabus topics
 * so dynamic `/topic/[slug]` labs never show only a single generic homepage link.
 */
export function buildTopicFallbackResources(topic: string): ConceptResource[] {
  const enc = encodeURIComponent(topic);
  const slugWords = topic.toLowerCase();
  const list: ConceptResource[] = [
    {
      type: 'Paper',
      source: 'arXiv Search',
      ref: `Recent & foundational papers on "${topic}"`,
      focus: 'Primary mathematical derivations and empirical ML benchmarks.',
      url: `https://arxiv.org/search/?query=${enc}&searchtype=all`,
      tags: ['paper', 'derivation'],
    },
    {
      type: 'Docs',
      source: 'PyTorch Documentation',
      ref: `API & math reference for "${topic}"`,
      focus: 'Production tensor shapes, numerical stability notes, and usage examples.',
      url: `https://pytorch.org/docs/stable/search.html?q=${enc}`,
      tags: ['code'],
    },
    {
      type: 'Book',
      source: 'Dive into Deep Learning (D2L)',
      ref: 'Interactive textbook with runnable math & code',
      focus: 'Side-by-side derivations and PyTorch/NumPy implementations.',
      url: 'https://d2l.ai/index.html',
      tags: ['derivation', 'code'],
    },
    {
      type: 'Video',
      source: '3Blue1Brown Visual Library',
      ref: 'Geometric intuition lessons',
      focus: 'Visual mental models for linear algebra, calculus, and neural networks.',
      url: 'https://www.3blue1brown.com/topics/neural-networks',
      tags: ['intuition', 'interactive'],
    },
  ];

  if (slugWords.includes('matrix') || slugWords.includes('svd') || slugWords.includes('eigen') || slugWords.includes('lora')) {
    list.unshift({
      type: 'Docs',
      source: 'NumPy Linear Algebra',
      ref: 'numpy.linalg Reference',
      focus: 'Exact decompositions, conditioning, and broadcasting behavior.',
      url: 'https://numpy.org/doc/stable/reference/routines.linalg.html',
      tags: ['code', 'refresher'],
    });
  } else if (slugWords.includes('prob') || slugWords.includes('bayes') || slugWords.includes('kalman') || slugWords.includes('dist') || slugWords.includes('kl')) {
    list.unshift({
      type: 'Interactive',
      source: 'Seeing Theory (Brown University)',
      ref: 'Visual Probability & Statistics',
      focus: 'Interactive browser simulations of distributions, expectation, and inference.',
      url: 'https://seeing-theory.brown.edu/index.html',
      tags: ['interactive', 'intuition', 'refresher'],
    });
  }

  return list.slice(0, 5);
}
