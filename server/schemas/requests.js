import { z } from 'zod';

export const UpdateSettingsSchema = z
  .object({
    provider: z.enum(['gemini', 'openai']).optional(),
    model: z.string().min(1).max(120).optional(),
    ttsProvider: z.enum(['gemini']).optional(),
    ttsVoice: z.string().min(1).max(80).optional(),
    ttsStyle: z.string().max(300).optional(),
    apiKey: z.string().max(500).optional(),
    clearApiKey: z.boolean().optional(),
  })
  .strict();

export const CreateProjectSchema = z.object({
  title: z.string().trim().min(1, 'عنوان المشروع مطلوب').max(200),
  idea: z.string().trim().min(1, 'فكرة الفيديو مطلوبة').max(5000),
  script: z.string().max(20000).optional(),
  audience: z.string().max(500).optional(),
  tone: z.string().max(80).optional(),
  promoPreset: z.string().max(80).optional(),
  hashtags: z.union([z.string(), z.array(z.string())]).optional(),
  format: z.enum(['reels', 'youtube', 'both']).optional(),
  mode: z.enum(['full', 'fast']).optional(),
  targetDuration: z.coerce.number().min(5).max(600).optional(),
  approvalMode: z.enum(['manual', 'auto']).optional(),
  ttsVoice: z.string().max(80).optional(),
  selectedAssets: z.array(z.string()).optional(),
  brand: z.record(z.string(), z.any()).optional(),
  audioSettings: z.record(z.string(), z.any()).optional(),
  motionSettings: z.record(z.string(), z.any()).optional(),
  renderSettings: z.record(z.string(), z.any()).optional(),
  coverOverrides: z.record(z.string(), z.any()).optional(),
});

export const UpdateProjectSchema = CreateProjectSchema.partial().extend({
  selectedCover: z.union([z.number(), z.string(), z.null()]).optional(),
  analytics: z.record(z.string(), z.any()).optional(),
});

export const AnalyticsSchema = z.object({
  retention3s: z.number().min(0).max(100).nullable().optional(),
  completionRate: z.number().min(0).max(100).nullable().optional(),
  notes: z.string().max(1000).optional(),
});

export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      return res.status(400).json({
        error: details.map((d) => `${d.path || 'body'}: ${d.message}`).join(' | '),
        details,
      });
    }
    req.body = result.data;
    return next();
  };
}
