import React from 'react';
import { getConceptByIdOrSlug } from '@/lib/curriculumServer';
import { BridgeWorkspace } from '@/components/BridgeWorkspace';
import type { Concept } from '@/lib/types';

function titleFromSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export default async function DynamicTopicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const existing = await getConceptByIdOrSlug(slug);

  const concept: Concept = existing ?? {
    id: slug,
    sem: 4,
    col: 3,
    track: 'Dynamic · Math → AI',
    domain: 'ML & Deep Learning',
    category: 'AI & ML',
    title: titleFromSlug(slug) || 'Dynamic Topic',
    summary: `On-demand Math → AI study workspace for ${titleFromSlug(slug)}.`,
    whereUsed: `Connects undergraduate linear algebra, calculus, or probability to ${titleFromSlug(slug)} inside modern ML systems.`,
    whyUsed: 'Understanding the governing equation clarifies stability, tensor shapes, and debugging.',
    prereqs: ['matrices', 'grad-descent'],
    vizType: 'gd',
    coreConcepts: [
      { title: 'Core idea', desc: `How ${titleFromSlug(slug)} operates mathematically inside ML pipelines.` },
      { title: 'Stability & shapes', desc: 'Verify input/output dimensions and numerical bounds.' },
    ],
    mathLatex: String.raw`f(x; \theta) = \arg\min_\theta \; \mathcal{L}(x, \theta)`,
    mlLatex: String.raw`\theta_{t+1} = \theta_t - \eta \nabla_\theta \mathcal{L}(x, \theta_t)`,
    explanations: {
      intuition: `Use the Study Tutor drawer on the right to generate a tailored explanation, derivation, or NumPy breakdown for **${titleFromSlug(slug)}**.`,
      balanced: `This dynamic workspace reuses the full Concept Studio—including the 2D/3D simulation stage, Equation ↔ NumPy X-Ray, and personal notes.`,
      exam: `Write down the objective, identify the free parameters, and check how gradients flow through **${titleFromSlug(slug)}**.`,
    },
    code: `import numpy as np\n\n# Starter NumPy sketch for ${titleFromSlug(slug)}\nx = np.random.randn(16, 4)\nw = np.random.randn(4, 1)\nout = x @ w`,
    codeNotes: 'Edit or ask the AI Tutor to expand this sketch with exact shapes and loss terms.',
    resources: [],
  };

  return <BridgeWorkspace concept={concept} />;
}
