import { CONCEPT_MAP } from '@/data/concepts';
import type { Concept, TutorQuickReply } from '@/lib/types';

/**
 * Returns true when a student asks an open-ended, broad, or underspecified
 * question (either starting a thread or mid-conversation) so the AI reply can
 * embed 2–3 contextual follow-up choice buttons inside the message bubble.
 */
export function isBroadTutorQuery(question: string): boolean {
  const q = question.trim().toLowerCase();
  if (!q) return false;
  const words = q.split(/\s+/).filter(Boolean);

  // Explicit broad / stuck / start probes up to 10 words
  if (
    words.length <= 10 &&
    /^(i\s+don'?t\s+(get|understand)|help(\s+me)?|where\s+(should\s+i|do\s+i|to)\s+start|what\s+should\s+i\s+(learn|do|review)|how\s+does\s+this\s+work|what\s+is\s+(this|the\s+point)|why\s+do\s+we\s+(need|use)\s+this|explain\s+(this|it|to\s+me|[a-z0-9-\s]{2,28})|tell\s+me\s+about|teach\s+me|confus(ed|ing)|lost|stuck|overview|summarize|summary)\b/.test(
      q
    )
  ) {
    return true;
  }

  // Very short bare topic mention (e.g. "chain rule", "transformers?", "matrices")
  if (
    words.length <= 4 &&
    !/\b(shape|line|bug|error|code|numpy|torch|calculate|compute|why\s+is|prove|derive)\b/.test(
      q
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Sanitizes model-returned inline quick-reply pills (max 3 concise buttons).
 */
export function sanitizeQuickReplies(raw: unknown): TutorQuickReply[] {
  if (!Array.isArray(raw)) return [];
  const clean: TutorQuickReply[] = [];
  const seenLabels = new Set<string>();

  for (let i = 0; i < raw.length && clean.length < 3; i++) {
    const item = raw[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    const rawLabel = typeof item.label === 'string' ? item.label.trim() : '';
    const rawPrompt = typeof item.prompt === 'string' ? item.prompt.trim() : '';
    if (rawLabel.length < 2 || rawPrompt.length < 4) continue;

    const label = rawLabel.slice(0, 44);
    if (seenLabels.has(label.toLowerCase())) continue;
    seenLabels.add(label.toLowerCase());

    clean.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 40)
          : `qr-${i + 1}`,
      label,
      prompt: rawPrompt.slice(0, 240),
    });
  }
  return clean;
}

/**
 * Generates contextual follow-up choice pills embedded directly inside the AI reply
 * when the student asks a broad question — replacing cluttered query-menu chrome.
 */
export function buildBroadQuestionReplies(opts: {
  intent: 'tutor' | 'advisor' | 'bridge_card';
  question: string;
  concept?: Concept;
  weakRoots?: string[];
  year?: number;
}): TutorQuickReply[] {
  const { intent, question, concept, weakRoots = [], year = 3 } = opts;
  const q = question.toLowerCase();

  if (intent === 'advisor' || !concept) {
    const firstWeakTitle = weakRoots[0] ? CONCEPT_MAP[weakRoots[0]]?.title : null;
    const replies: TutorQuickReply[] = [
      {
        id: 'adv-track',
        label: `Curate Stage ${year} path`,
        prompt: `Curate a focused prerequisite-ordered study path for my Stage ${year} progress.`,
      },
      firstWeakTitle
        ? {
            id: 'adv-weak',
            label: `Fix ${firstWeakTitle.slice(0, 22)}`,
            prompt: `Explain why ${firstWeakTitle} was flagged as a gap and what to do first.`,
          }
        : {
            id: 'adv-gaps',
            label: 'Check my weak areas',
            prompt: 'Analyze my current progress and tell me what foundational gap to fix first.',
          },
      q.includes('transformer') || q.includes('attention') || q.includes('llm')
        ? {
            id: 'adv-bridge',
            label: 'Math before Transformers',
            prompt: 'Show the exact math concepts I need before Self-Attention & Transformers.',
          }
        : {
            id: 'adv-ml-bridge',
            label: 'How math powers ML',
            prompt: 'Give a crisp overview of how Sem 1–2 math connects to Sem 5–7 deep learning.',
          },
    ];
    return replies.slice(0, 3);
  }

  const title = concept.title;
  const rootTitle = concept.prereqs[0] ? CONCEPT_MAP[concept.prereqs[0]]?.title : null;

  return [
    {
      id: `tut-analogy-${concept.id}`,
      label: 'Everyday analogy',
      prompt: `Explain ${title} with a simple everyday analogy before touching formulas.`,
    },
    {
      id: `tut-vars-${concept.id}`,
      label: 'Decode each variable',
      prompt: `Explain what every variable in ${title}'s equation means and represents in ML shapes.`,
    },
    rootTitle && q.includes('stuck')
      ? {
          id: `tut-root-${concept.id}`,
          label: `Review ${rootTitle.slice(0, 20)}`,
          prompt: `How does ${rootTitle} directly feed into ${title}?`,
        }
      : {
          id: `tut-sim-${concept.id}`,
          label: 'Break the simulation',
          prompt: `Suggest a simulation parameter experiment to see a failure mode in ${title}.`,
        },
  ];
}
