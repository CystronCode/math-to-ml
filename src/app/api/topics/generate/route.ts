import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CONCEPT_MAP } from '@/data/concepts';
import { rowToConcept, type StoredConceptRow } from '@/lib/curriculum';
import {
  evaluateInputGuardrails,
  sanitizeTutorAnswer,
  validateAndRepairLatex,
  validateNumPyCodeSnippet,
  validateQuizQuestions,
} from '@/lib/aiGuardrails';
import { generateStructuredJson } from '@/lib/llmProvider';
import { evaluateSafeExpr } from '@/lib/safeExpr';
import type { DynamicSimSpec } from '@/lib/simSchemas';
import { slugifyTopic } from '@/lib/slug';
import { getVerifiedServerUser } from '@/lib/supabase/server';
import type { Concept } from '@/lib/types';
import { generatedConceptPayloadSchema } from '@/lib/validation';

const generateTopicReqSchema = z.object({
  topic: z.string().trim().min(2).max(120),
  customFocus: z.enum(['balanced', 'intuition', 'code', 'derivation']).default('balanced'),
  forceRegenerate: z.boolean().default(false),
});

function verifyDynamicSim(sim?: DynamicSimSpec): DynamicSimSpec | null {
  if (!sim) return null;
  try {
    const vars: Record<string, number> = { x: 1.0 };
    for (const s of sim.sliders) vars[s.key] = s.defaultValue;

    if (sim.kind === 'function_plot_1d') {
      for (const testX of [-2, -0.5, 0, 0.5, 2]) {
        evaluateSafeExpr(sim.expression, { ...vars, x: testX });
      }
    } else if (sim.kind === 'bar_comparison') {
      if (sim.labels.length !== sim.expressions.length) return null;
      for (const ex of sim.expressions) {
        evaluateSafeExpr(ex, vars);
      }
    }

    if (sim.labMission) {
      evaluateSafeExpr(sim.labMission.successPredicate, vars);
    }
    return sim;
  } catch {
    return null;
  }
}

function buildVerifiedDynamicSimForTopic(topic: string): DynamicSimSpec {
  const lower = topic.toLowerCase();
  if (lower.includes('lora') || lower.includes('rank') || lower.includes('matrix')) {
    return {
      kind: 'bar_comparison',
      title: `${topic} — Parameter & Rank Trade-off`,
      subtitle: 'Compare dense weight count d·k against low-rank adapter parameters r·(d + k).',
      formulaLatex: 'W = W_0 + B A, \\quad \\text{params} = r(d + k) \\ll d \\cdot k',
      labels: ['Dense (×10³)', 'Low-Rank (×10³)', 'Compression %'],
      expressions: ['(d * k) / 1000', '(r * (d + k)) / 1000', '(1 - (r * (d + k)) / (d * k)) * 100'],
      sliders: [
        { key: 'd', label: 'Hidden Dim d', min: 128, max: 1024, step: 64, defaultValue: 512 },
        { key: 'k', label: 'Projection Dim k', min: 128, max: 1024, step: 64, defaultValue: 512 },
        { key: 'r', label: 'Adapter Rank r', min: 2, max: 64, step: 2, defaultValue: 32 },
      ],
      labMission: {
        id: 'dyn-lora-mission',
        prompt:
          'Achieve > 95% parameter savings on a 768×768 layer by tuning rank r <= 16.',
        hint: 'Raise d and k to 768 and lower Adapter Rank r to 16 or below.',
        successPredicate: 'd >= 768 && k >= 768 && r <= 16',
        successSummary: 'Verified: rank-16 adapters cut trainable weights by over 95%.',
      },
    };
  }

  if (lower.includes('fourier') || lower.includes('wave') || lower.includes('freq') || lower.includes('positional') || lower.includes('rope')) {
    return {
      kind: 'function_plot_1d',
      title: `${topic} — Harmonic Basis & Frequency Superposition`,
      subtitle: 'Adjust fundamental and harmonic frequencies to see how sinusoidal basis waves encode structure.',
      xMin: -4,
      xMax: 4,
      formulaLatex: 'f(x) = a \\cos(\\omega_1 x) + b \\sin(\\omega_2 x)',
      expression: 'a * cos(w1 * x) + b * sin(w2 * x)',
      showDerivative: true,
      sliders: [
        { key: 'a', label: 'Low-Freq Amplitude a', min: 0.2, max: 2.0, step: 0.1, defaultValue: 1.0 },
        { key: 'w1', label: 'Base Frequency ω₁', min: 0.5, max: 4.0, step: 0.25, defaultValue: 1.0 },
        { key: 'b', label: 'Harmonic Mix b', min: 0.0, max: 1.5, step: 0.1, defaultValue: 0.4 },
        { key: 'w2', label: 'High Frequency ω₂', min: 1.0, max: 8.0, step: 0.5, defaultValue: 3.0 },
      ],
      labMission: {
        id: 'dyn-freq-mission',
        prompt:
          'Synthesize a multi-scale wave by combining a low base frequency (ω₁ <= 1.0) with a strong high-frequency harmonic (ω₂ >= 5.5, b >= 0.8).',
        hint: 'Set ω₁ <= 1.0, Harmonic Mix b >= 0.8, and ω₂ >= 5.5.',
        successPredicate: 'w1 <= 1.0 && w2 >= 5.5 && b >= 0.8',
        successSummary: 'Verified: orthogonal low- and high-frequency modes capture coarse and fine position simultaneously.',
      },
    };
  }

  return {
    kind: 'function_plot_1d',
    title: `${topic} — Regularized Objective & Sensitivity Curve`,
    subtitle: 'Explore how gain α and regularization penalty λ reshape the response curve and its local derivative.',
    xMin: -4,
    xMax: 4,
    formulaLatex: 'g(x) = \\alpha \\tanh(k x) + \\tfrac{1}{2} \\lambda x^2',
    expression: 'alpha * tanh(k * x) + 0.5 * lam * x^2',
    showDerivative: true,
    sliders: [
      { key: 'alpha', label: 'Signal Gain α', min: 0.2, max: 2.5, step: 0.1, defaultValue: 1.1 },
      { key: 'k', label: 'Steepness k', min: 0.4, max: 3.0, step: 0.1, defaultValue: 1.2 },
      { key: 'lam', label: 'Regularization λ', min: 0.0, max: 1.2, step: 0.05, defaultValue: 0.15 },
    ],
    labMission: {
      id: 'dyn-curve-mission',
      prompt:
        'Increase steepness k >= 2.2 and add quadratic regularization λ >= 0.55 so outer tails retain non-zero curvature.',
      hint: 'Drag Steepness k above 2.2 and Regularization λ above 0.55.',
      successPredicate: 'k >= 2.2 && lam >= 0.55',
      successSummary: 'Verified: adding λx² keeps gradients informative even when tanh(kx) saturates.',
    },
  };
}

function buildFallbackDynamicConcept(
  topic: string,
  slug: string,
  customFocus: string
): Concept {
  const sim = buildVerifiedDynamicSimForTopic(topic);
  const focusNote =
    customFocus === 'code'
      ? 'Customized for code & tensor shape inspection.'
      : customFocus === 'derivation'
        ? 'Customized for formal derivation & boundary invariants.'
        : 'Customized with plain-English daily-life intuition & hands-on simulation.';

  return {
    id: slug,
    sem: 5,
    col: 4,
    track: 'Dynamic Workspace · Math → AI',
    domain: 'ML & Deep Learning',
    category: 'AI & ML',
    title: topic,
    isDynamic: true,
    summary: `${focusNote} Connects the governing mathematical transformation of ${topic} directly to vectorized NumPy execution and interactive parameter bounds.`,
    dailyLifeExample: `Think of ${topic} like calibrating a precision instrument: instead of trusting raw noisy measurements blindly, you combine structural priors with incoming signal weights so every adjustment stays stable.`,
    whereUsed: `Used in modern ML and scientific AI pipelines where ${topic} controls representation conditioning, estimator variance, or parameter efficiency.`,
    whyUsed: `Without the mathematical structure of ${topic}, naive parameter updates either overfit high-dimensional noise or lose numerical stability across steps.`,
    prereqs: ['matrices', 'bayes', 'grad-descent'].filter((id) => Boolean(CONCEPT_MAP[id])),
    vizType: 'gd',
    dynamicSim: sim,
    labMission: sim.labMission,
    coreConcepts: [
      {
        title: 'State & Parameter Mapping',
        desc: `Defines the explicit arrays and linear/nonlinear operators governing ${topic}.`,
        codeLines: [3, 4, 5],
      },
      {
        title: 'Conditioned Update Step',
        desc: 'Balances raw observation sensitivity against regularization or prior uncertainty.',
        codeLines: [7, 8, 9],
      },
      {
        title: 'Shape & Stability Verification',
        desc: 'Confirms output dimensions and bounded norm across batched inputs.',
        codeLines: [11, 12],
      },
    ],
    mathLatex: sim.formulaLatex ?? String.raw`f(x; \theta) = \alpha \tanh(k x) + \tfrac{1}{2}\lambda \|x\|_2^2`,
    mlLatex: String.raw`\theta_{t+1} = \theta_t - \eta \left(\nabla_\theta \mathcal{L}(x, \theta_t) + \lambda \theta_t\right)`,
    explanations: {
      intuition: `In plain terms, **${topic}** gives a model a disciplined mathematical rule for weighing signal against structure. Use the interactive simulation on the right to complete the Lab Mission and see how each parameter reshapes the curve and its derivative.`,
      balanced: `In production ML libraries, **${topic}** compiles down to batched matrix multiplications and elementwise conditioning. Tracking inner tensor dimensions and conditioning constants prevents silent broadcasting bugs and exploding updates.`,
      exam: `To derive or audit **${topic}**, write out the objective functional, differentiate with respect to the active parameters, check positive-semidefiniteness or rank constraints, and verify asymptotic behavior as regularization $\\lambda \\to 0$ vs. $\\lambda \\to \\infty$.`,
    },
    code: `import numpy as np\n\n# Vectorized NumPy reference for ${topic}\nx = np.linspace(-3.0, 3.0, 64).reshape(64, 1)  # Batched 1D grid (64, 1)\nW = np.array([[1.2, -0.6, 0.8]])               # Projection weights (1, 3)\nreg_lambda = 0.25\n\nprojected = np.tanh(x @ W)                     # Nonlinear basis (64, 3)\npenalty = 0.5 * reg_lambda * (x ** 2)          # Conditioning term (64, 1)\nresponse = projected.mean(axis=1, keepdims=True) + penalty\n\nassert response.shape == (64, 1)\nprint(f"${topic} output shape: {response.shape}, mean={response.mean():.3f}")`,
    codeNotes: `Click each Math Building Block on the left to highlight the corresponding NumPy lines for ${topic}.`,
    resources: [
      {
        type: 'Book',
        source: 'Mathematics for Machine Learning (Deisenroth, Faisal, Ong)',
        ref: 'Foundational Linear Algebra, Calculus & Probability Chapters',
        focus: `Trace the core linear algebra and probability identities supporting ${topic}.`,
        url: 'https://mml-book.github.io/',
      },
    ],
    quiz: [
      {
        q: `What breaks first in an implementation of ${topic} if inner matrix dimensions or broadcasting axes are misaligned?`,
        opts: [
          'Either a runtime shape error or silent outer-product broadcasting that corrupts batch independence',
          'Python automatically sorts the feature columns to fix the mismatch',
          'All gradients become identically 1.0 without changing the output shape',
          'Training loss immediately reaches exact zero on unseen test data',
        ],
        ans: 0,
        rootId: 'matrices',
        explain:
          'Mismatched `(N, 1)` vs `(N,)` shapes in NumPy/PyTorch silently broadcast into `(N, N)` matrices or raise dimension errors.',
        depth: 'code_debug',
      },
      {
        q: `Why does ${topic} balance signal gain against a conditioning or regularization term?`,
        opts: [
          'To keep sensitivity bounded and prevent high-variance overshoot when inputs are noisy or ill-conditioned',
          'To eliminate all matrix multiplications from the forward pass',
          'To force every hidden representation to equal zero regardless of input',
          'Because hardware GPUs cannot multiply floating-point numbers without it',
        ],
        ans: 0,
        rootId: 'grad-descent',
        explain:
          'Conditioning and regularization bound curvature and variance so parameter updates remain stable.',
        depth: 'intuition',
      },
      {
        q: `When differentiating $g(x) = \\alpha \\tanh(k x) + \\tfrac{1}{2}\\lambda x^2$ with respect to $x$, what role does $\\lambda x$ play as $|x|$ grows large?`,
        opts: [
          'While $\\operatorname{sech}^2(kx) \\to 0$ saturates, the linear $\\lambda x$ term preserves non-zero restorative slope',
          'It forces the derivative to zero everywhere on $(-\\infty, \\infty)$',
          'It makes the function non-differentiable at every integer $x$',
          'It cancels $\\alpha$ at $x = 0$',
        ],
        ans: 0,
        rootId: 'chain-rule',
        explain:
          '$g\'(x) = \\alpha k \\operatorname{sech}^2(kx) + \\lambda x$; when $\\tanh$ saturates in the tails, $\\lambda x$ prevents dead zero gradients.',
        depth: 'derivation',
      },
    ],
  };
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = generateTopicReqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Enter a valid math or AI topic between 2 and 120 characters.' },
      { status: 400 }
    );
  }

  const { topic: rawTopic, customFocus, forceRegenerate } = parsed.data;
  const guard = evaluateInputGuardrails(rawTopic, 120);
  if (guard.blocked) {
    return NextResponse.json(
      { error: guard.reason ?? 'Only mathematics and AI/ML topics can generate a study workspace.' },
      { status: 400 }
    );
  }
  const topic = guard.sanitizedText;

  const slug = slugifyTopic(topic);
  if (!slug) {
    return NextResponse.json({ error: 'Topic must contain alphanumeric characters.' }, { status: 400 });
  }

  if (CONCEPT_MAP[slug] && !forceRegenerate) {
    return NextResponse.json({
      concept: CONCEPT_MAP[slug],
      cached: true,
      fallbackUsed: false,
      diagnostic: null,
      slug,
    });
  }

  const { supabase, user } = await getVerifiedServerUser();

  if (supabase && !forceRegenerate) {
    const { data: existing } = await supabase
      .from('concepts')
      .select('id, source, status, created_by, sem, domain, title, summary, payload, updated_at')
      .eq('id', slug)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({
        concept: rowToConcept(existing as StoredConceptRow),
        cached: true,
        fallbackUsed: false,
        diagnostic: null,
        slug,
      });
    }
  }

  const baseConcept = buildFallbackDynamicConcept(topic, slug, customFocus);

  const focusDirective =
    customFocus === 'code'
      ? 'Emphasize vectorized NumPy implementation, tensor shapes, and broadcasting traps.'
      : customFocus === 'derivation'
        ? 'Emphasize formal mathematical derivation, assumptions, and proof invariants.'
        : customFocus === 'intuition'
          ? 'Emphasize vivid daily-life intuition and geometric meaning before symbols.'
          : 'Balance intuition, governing equations, and NumPy execution.';

  const llmOut = await generateStructuredJson({
    systemPrompt: `You author rigorous, interactive Math-to-AI concept workspaces.
${focusDirective}
Return ONLY valid JSON matching:
{
  "title": "Clean concept title",
  "sem": 4,
  "domain": "Linear Algebra" | "Multivariable Calculus" | "Probability & Info Theory" | "Optimization" | "ML & Deep Learning",
  "summary": "1-2 concrete sentences",
  "dailyLifeExample": "Vivid everyday non-jargon analogy",
  "whereUsed": "Concrete ML models/pipelines using this",
  "whyUsed": "What breaks mathematically without it",
  "prereqs": ["1-3 IDs from: matrices, chain-rule, jacobians, eigenvalues, gradient, dot-product, bayes, random-vars, svd, hessians, info-theory, grad-descent, backprop, softmax, pca, self-attention"],
  "mathLatex": "Valid KaTeX math formula (no surrounding $)",
  "mlLatex": "Valid KaTeX ML formula (no surrounding $)",
  "intuition": "Plain-English intuition paragraph",
  "balanced": "Balanced math-to-ML explanation",
  "exam": "Rigorous derivation & boundary conditions",
  "coreConcepts": [{"title": "...", "desc": "..."}, {"title": "...", "desc": "..."}, {"title": "...", "desc": "..."}],
  "code": "10-16 lines of clean, runnable NumPy code with comments and shape notes",
  "codeNotes": "One concrete takeaway about the NumPy code",
  "dynamicSim": {
    "kind": "function_plot_1d",
    "title": "Interactive plot title",
    "subtitle": "What dragging sliders demonstrates",
    "xMin": -4,
    "xMax": 4,
    "formulaLatex": "KaTeX formula",
    "expression": "Safe math expression using ONLY x, slider keys, +, -, *, /, ^, exp, log, sin, cos, tanh, abs, sqrt, sigmoid, relu (e.g. a * tanh(k * x))",
    "showDerivative": true,
    "sliders": [{"key": "a", "label": "Amplitude a", "min": 0.2, "max": 2.5, "step": 0.1, "defaultValue": 1.0}],
    "labMission": {
      "id": "m1",
      "prompt": "Concrete slider goal for the student",
      "hint": "Exact slider hint",
      "successPredicate": "Safe comparison expression over slider keys, e.g. a >= 1.8",
      "successSummary": "What the student just verified"
    }
  },
  "quiz": [
    {"q": "Question 1", "opts": ["A", "B", "C", "D"], "ans": 0, "explain": "Why"}
  ]
}`,
    userPrompt: `Generate an interactive Math-to-AI workspace for: "${topic}"`,
    schema: generatedConceptPayloadSchema,
    maxTokens: 1400,
    timeoutMs: 11000,
  });

  let finalConcept: Concept = baseConcept;
  let fallbackUsed = true;
  let diagnostic: string | null = null;

  if (llmOut.ok) {
    const d = llmOut.data;
    const rawSim = verifyDynamicSim(d.dynamicSim);
    const verifiedSim = rawSim
      ? {
          ...rawSim,
          formulaLatex: rawSim.formulaLatex
            ? validateAndRepairLatex(
                rawSim.formulaLatex,
                baseConcept.dynamicSim?.formulaLatex ?? baseConcept.mathLatex
              )
            : undefined,
        }
      : baseConcept.dynamicSim!;
    const validPrereqs = d.prereqs.filter((id) => Boolean(CONCEPT_MAP[id]));
    const cleanQuiz = d.quiz ? validateQuizQuestions(d.quiz) : [];

    finalConcept = {
      ...baseConcept,
      title: sanitizeTutorAnswer(d.title),
      sem: d.sem,
      col: Math.min(6, Math.max(0, d.sem - 1)),
      track: `Dynamic · Sem ${d.sem} ${d.domain}`,
      domain: d.domain,
      summary: sanitizeTutorAnswer(d.summary),
      dailyLifeExample: sanitizeTutorAnswer(d.dailyLifeExample),
      whereUsed: sanitizeTutorAnswer(d.whereUsed),
      whyUsed: sanitizeTutorAnswer(d.whyUsed),
      prereqs: validPrereqs.length > 0 ? validPrereqs : baseConcept.prereqs,
      mathLatex: validateAndRepairLatex(d.mathLatex, baseConcept.mathLatex),
      mlLatex: validateAndRepairLatex(d.mlLatex, baseConcept.mlLatex),
      explanations: {
        intuition: sanitizeTutorAnswer(d.intuition),
        balanced: sanitizeTutorAnswer(d.balanced),
        exam: sanitizeTutorAnswer(d.exam),
      },
      coreConcepts: d.coreConcepts ?? baseConcept.coreConcepts,
      code: validateNumPyCodeSnippet(d.code, baseConcept.code),
      codeNotes: sanitizeTutorAnswer(d.codeNotes),
      dynamicSim: verifiedSim,
      labMission: verifiedSim.labMission ?? d.labMission ?? baseConcept.labMission,
      quiz:
        cleanQuiz.length > 0
          ? cleanQuiz.map((q) => ({
              ...q,
              rootId: validPrereqs[0] ?? 'matrices',
            }))
          : baseConcept.quiz,
    };
    fallbackUsed = false;
  } else if (llmOut.provider !== 'none') {
    diagnostic = llmOut.diagnostic;
  }

  if (supabase && user) {
    await supabase.from('concepts').upsert(
      {
        id: slug,
        source: 'ai_generated',
        status: 'draft',
        created_by: user.id,
        sem: finalConcept.sem,
        domain: finalConcept.domain,
        title: finalConcept.title,
        summary: finalConcept.summary,
        payload: finalConcept,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  }

  return NextResponse.json({
    concept: finalConcept,
    cached: false,
    fallbackUsed,
    diagnostic,
    slug,
  });
}
