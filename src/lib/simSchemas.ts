import { z } from 'zod';

export const simLabMissionSchema = z.object({
  id: z.string().min(1).max(48),
  prompt: z.string().min(4).max(220),
  hint: z.string().min(2).max(220),
  successPredicate: z.string().min(2).max(180),
  successSummary: z.string().min(4).max(200),
});

export const simSliderSchema = z.object({
  key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,16}$/),
  label: z.string().min(1).max(40),
  symbol: z.string().max(24).optional(),
  description: z.string().max(160).optional(),
  formulaRole: z.string().max(48).optional(),
  effectHint: z.string().max(140).optional(),
  min: z.number().finite(),
  max: z.number().finite(),
  step: z.number().positive().finite(),
  defaultValue: z.number().finite(),
});

export const functionPlot1DSpecSchema = z.object({
  kind: z.literal('function_plot_1d'),
  title: z.string().min(2).max(80),
  subtitle: z.string().max(180).optional(),
  xMin: z.number().finite().default(-5),
  xMax: z.number().finite().default(5),
  formulaLatex: z.string().max(180).optional(),
  expression: z.string().min(1).max(160),
  showDerivative: z.boolean().default(true),
  sliders: z.array(simSliderSchema).max(4).default([]),
  labMission: simLabMissionSchema.optional(),
});

export const barComparisonSpecSchema = z.object({
  kind: z.literal('bar_comparison'),
  title: z.string().min(2).max(80),
  subtitle: z.string().max(180).optional(),
  formulaLatex: z.string().max(180).optional(),
  labels: z.array(z.string().min(1).max(20)).min(2).max(8),
  expressions: z.array(z.string().min(1).max(120)).min(2).max(8),
  sliders: z.array(simSliderSchema).max(4).default([]),
  labMission: simLabMissionSchema.optional(),
});

export const vectorTransform2DSpecSchema = z.object({
  kind: z.literal('vector_transform_2d'),
  title: z.string().min(2).max(80),
  subtitle: z.string().max(180).optional(),
  formulaLatex: z.string().max(180).optional(),
  sliders: z.array(simSliderSchema).max(4).default([]),
  labMission: simLabMissionSchema.optional(),
});

export const dynamicSimSpecSchema = z.discriminatedUnion('kind', [
  functionPlot1DSpecSchema,
  barComparisonSpecSchema,
  vectorTransform2DSpecSchema,
]);

export type DynamicSimSpec = z.infer<typeof dynamicSimSpecSchema>;
