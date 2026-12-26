import { z } from 'zod';

export const ResearchOutputSchema = z.object({
  facts: z.array(
    z.object({
      claim: z.string().min(1),
      url: z.string().url(),
    })
  ),
  open_questions: z.array(z.string()).default([]),
});

export const ScriptOutputSchema = z.object({
  hooks: z.array(z.string().min(1)).length(5),
  chosen_hook: z.string().min(1),
  beats: z
    .array(
      z.object({
        text: z.string().min(1),
        purpose: z.string().min(1),
        claim_source: z.string().default(''),
      })
    )
    .min(2),
});

export const ReviewOutputSchema = z
  .object({
    scores: z.object({
      hook: z.number().min(1).max(10),
      clarity: z.number().min(1).max(10),
      dialect: z.number().min(1).max(10),
      pacing: z.number().min(1).max(10),
      truthfulness: z.number().min(1).max(10),
    }),
    issues: z.array(
      z.object({
        quote: z.string(),
        problem: z.string().min(1),
        fix: z.string().min(1),
      })
    ),
    pass: z.boolean(),
  })
  .transform((val) => {
    const allEightOrMore = Object.values(val.scores).every((s) => s >= 8);
    return { ...val, pass: allEightOrMore };
  });

export const ALLOWED_TEMPLATES = ['hero-hook', 'screen-guide', 'comparison', 'stat-number', 'cta-outro'];

export const StoryboardOutputSchema = z.object({
  shots: z
    .array(
      z.object({
        start_word: z.number().int().min(0),
        end_word: z.number().int().min(0),
        template: z.enum(ALLOWED_TEMPLATES),
        asset: z.string().default(''),
        text: z.string().default(''),
        motion: z.string().default(''),
        sfx: z.string().default(''),
      })
    )
    .min(1),
  missing_assets: z.array(z.string()).default([]),
});

export const AssetsOutputSchema = z.object({
  assets: z.array(
    z.object({
      shot_id: z.union([z.number(), z.string()]),
      path: z.string().default(''),
      source: z.string().default(''),
      license: z.string().default(''),
    })
  ),
  requests: z.array(z.string()).default([]),
});

export const QaOutputSchema = z.object({
  issues: z.array(
    z.object({
      time: z.string(),
      severity: z.enum(['low', 'medium', 'high', 'critical']).or(z.string()),
      problem: z.string().min(1),
      fix: z.string().min(1),
      stage: z.string().min(1),
    })
  ),
  pass: z.boolean(),
});

export function validateAgentOutput(schema, agentName, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .join(' | ');
    throw new Error(`فشل التحقق من مخرجات (${agentName}): ${details}`);
  }
  return result.data;
}
