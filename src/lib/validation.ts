import { z } from 'zod';

export const explanationModeSchema = z.enum(['intuition', 'balanced', 'exam']);
export const learnerPersonaSchema = z.enum([
  'intuition_first',
  'builder',
  'exam_sprint',
  'pre_class',
]);
export const symbolComfortSchema = z.enum(['anxious', 'comfortable', 'proof_ready']);
export const academicYearSchema = z.coerce.number().int().min(1).max(4);
export const masteryStatusSchema = z.enum(['refresh', 'getting_clear', 'solid']);
export const analogyDomainSchema = z.enum([
  'visual_geometry',
  'everyday_realworld',
  'code_first',
  'formal_proof',
]);
export const verbositySchema = z.enum(['concise', 'step_by_step']);

export const signInSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const signUpSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

export const updatePasswordSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const preferencesSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Enter your name.')
    .max(60, 'Display name must be 60 characters or fewer.'),
  year: academicYearSchema.default(3),
  semester: z.coerce.number().int().min(1).max(7).default(5),
  mode: explanationModeSchema,
  persona: learnerPersonaSchema.default('intuition_first'),
  symbolComfort: symbolComfortSchema.default('comfortable'),
  lastConceptId: z.string().max(64).nullable().optional(),
  passwordSet: z.boolean().optional(),
  setupDone: z.boolean().optional(),
});

export const learnerMemorySchema = z.object({
  preferredDepth: explanationModeSchema.default('balanced'),
  analogyDomain: analogyDomainSchema.default('visual_geometry'),
  verbosity: verbositySchema.default('concise'),
  mathComfort: symbolComfortSchema.default('comfortable'),
  recurringPatterns: z.array(z.string().trim().max(120)).max(8).default([]),
  strengths: z.array(z.string().trim().max(120)).max(8).default([]),
  updatedAt: z.string().max(64).optional(),
});

export const progressSchema = z.object({
  conceptId: z.string().trim().min(1).max(64),
  status: masteryStatusSchema,
});

export const weakQueueSchema = z.object({
  conceptId: z.string().trim().min(1).max(64),
  rootId: z.string().trim().min(1).max(64),
  sourceQuiz: z.string().trim().min(1).max(120).default('Readiness Check'),
});

export const noteSchema = z.object({
  conceptId: z.string().trim().min(1).max(64),
  body: z.string().max(5000, 'Note must be 5,000 characters or fewer.'),
});

export const tutorHistoryItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(800),
});

export const userLearningContextSchema = z.object({
  displayName: z.string().trim().max(60).optional(),
  year: academicYearSchema.optional(),
  goal: learnerPersonaSchema.optional(),
  solidConcepts: z.array(z.string().max(64)).max(28).optional(),
  refreshConcepts: z.array(z.string().max(64)).max(28).optional(),
  weakRoots: z.array(z.string().max(64)).max(12).optional(),
  recentMistakes: z.array(z.string().max(180)).max(6).optional(),
  lastConceptId: z.string().max(64).nullable().optional(),
});

export const explainRequestSchema = z.object({
  intent: z.enum(['tutor', 'bridge_card', 'advisor']).default('tutor'),
  conceptId: z.string().trim().min(1).max(64).optional(),
  outsideTopic: z.string().trim().min(2).max(120).optional(),
  mode: explanationModeSchema.default('balanced'),
  question: z.string().trim().min(2, 'Enter a question of at least 2 characters.').max(800),
  history: z.array(tutorHistoryItemSchema).max(12).optional(),
  learnerMemory: learnerMemorySchema.optional(),
  userContext: userLearningContextSchema.optional(),
  simParams: z.record(z.string().max(32), z.number().finite()).optional(),
  weakRoots: z.array(z.string().max(64)).max(12).optional(),
});

export const tutorProposedActionSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string().min(1).max(48),
    type: z.literal('set_sim_params'),
    label: z.string().min(1).max(80),
    reason: z.string().min(1).max(160),
    params: z.record(z.string().max(32), z.number().finite()),
  }),
  z.object({
    id: z.string().min(1).max(48),
    type: z.literal('apply_preset'),
    label: z.string().min(1).max(80),
    reason: z.string().min(1).max(160),
    presetId: z.string().min(1).max(48),
  }),
  z.object({
    id: z.string().min(1).max(48),
    type: z.literal('flag_weak_root'),
    label: z.string().min(1).max(80),
    reason: z.string().min(1).max(160),
    rootId: z.string().min(1).max(64),
  }),
  z.object({
    id: z.string().min(1).max(48),
    type: z.literal('jump_to_prereq'),
    label: z.string().min(1).max(80),
    reason: z.string().min(1).max(160),
    conceptId: z.string().min(1).max(64),
  }),
  z.object({
    id: z.string().min(1).max(48),
    type: z.literal('open_bridge_card'),
    label: z.string().min(1).max(80),
    reason: z.string().min(1).max(160),
    topic: z.string().min(2).max(120),
  }),
]);

export function getPasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
} {
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'] as const;
  return {
    score: score as 0 | 1 | 2 | 3 | 4,
    label: labels[score] ?? 'Too short',
  };
}
