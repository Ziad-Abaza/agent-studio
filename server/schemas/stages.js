import { z } from 'zod';

export const SceneSchema = z.object({
  id: z.union([z.number(), z.string()]),
  title: z.string().min(1),
  startSec: z.number().min(0),
  endSec: z.number().min(0),
  narration: z.string().default(''),
  onScreenText: z.string().default(''),
  visualType: z.string().default('hero-hook'),
  visualDirection: z.string().nullish().transform((v) => v ?? ''),
  imagePrompt: z.string().nullish().transform((v) => v ?? ''),
  statNumber: z.union([z.string(), z.number(), z.null()]).optional().default(null),
  statPrefix: z.string().optional(),
  statValue: z.number().nullable().optional(),
  statSuffix: z.string().optional(),
  beforeText: z.string().nullish().transform((v) => v ?? undefined),
  afterText: z.string().nullish().transform((v) => v ?? undefined),
  assetName: z.string().nullish().transform((v) => v ?? undefined),
  assetType: z.string().optional(),
  assetWidth: z.number().nullable().optional(),
  assetHeight: z.number().nullable().optional(),
  assetReason: z.string().optional(),
  useTextTemplate: z.boolean().optional(),
  crop: z.any().optional(),
  zoom: z.any().optional(),
  resolvedImage: z.string().optional(),
  imageUrl: z.string().optional(),
  imageSource: z.string().optional(),
  audioDuration: z.number().optional(),
});

export const PlanningOutputSchema = z.object({
  summary: z.string().min(1),
  hook: z.string().min(1),
  totalDuration: z.number().positive(),
  scenes: z.array(SceneSchema).min(1),
  shots: z.array(z.any()).optional(),
  missing_assets: z.array(z.string()).optional(),
  generatedBy: z.string().optional(),
  subtitleCues: z.array(z.any()).optional(),
});

export const DirectorOutputSchema = z.object({
  shots: z.array(z.any()).min(1),
  missing_assets: z.array(z.string()).default([]),
  shotCount: z.number().int().min(1),
});

export const MotionOutputSchema = z.object({
  previewUrl: z.string().min(1),
  youtubePreviewUrl: z.string().nullable().optional(),
  audioUrl: z.string().nullable().optional(),
  sceneCount: z.number().int().min(1),
  resolution: z.string().min(1),
  fps: z.number().int().positive(),
});

export const MontageOutputSchema = z.object({
  srtUrl: z.string().min(1),
  voiceUrl: z.string().nullable().optional(),
  audioUrl: z.string().nullable().optional(),
  srtContent: z.string(),
  cueCount: z.number().int().min(0),
  cutPlan: z.array(
    z.object({
      sceneId: z.union([z.number(), z.string()]),
      sceneTitle: z.string(),
      startSec: z.number(),
      endSec: z.number(),
      sourceClip: z.string(),
    })
  ),
});

export const CoversOutputSchema = z.object({
  variants: z
    .array(
      z.object({
        id: z.number().int(),
        label: z.string().min(1),
        url: z.string().min(1),
        pngUrl: z.string().nullable().optional(),
      })
    )
    .min(1),
});

export const ExportOutputSchema = z.object({
  outputs: z.array(
    z.object({
      label: z.string().min(1),
      url: z.string().min(1),
      type: z.enum(['video', 'image', 'bundle']),
    })
  ),
  ffmpegAvailable: z.boolean(),
});

export const STAGE_SCHEMAS = {
  planning: PlanningOutputSchema,
  director: DirectorOutputSchema,
  motion: MotionOutputSchema,
  montage: MontageOutputSchema,
  covers: CoversOutputSchema,
  export: ExportOutputSchema,
};

export function validateStageOutput(stage, data) {
  const schema = STAGE_SCHEMAS[stage];
  if (!schema) {
    throw new Error(`لا يوجد مخطط تحقق (zod) للمرحلة: ${stage}`);
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .join(' | ');
    throw new Error(`فشل التحقق من مخرجات مرحلة (${stage}): ${details}`);
  }
  return result.data;
}
