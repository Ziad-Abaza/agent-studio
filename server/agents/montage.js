import fs from 'fs';
import path from 'path';
import { DIRS, appendLog, listRawAssets } from '../store.js';
import { prepareProjectVisualAssets, generateProMotionHtml } from '../motionEngine.js';
import { buildSubtitleCues } from '../stt.js';
import { ensureProjectAudio, formatSrtTime } from '../services/audioPipeline.js';

export async function runMontageAgent(project) {
  appendLog(project, 'montage', 'بدأ وكيل المونتاج والترجمة في توليد الصوت، الموسيقى، وملف الترجمة SRT...');
  const plan = project.stages?.planning?.output;
  if (!plan || !Array.isArray(plan.scenes) || plan.scenes.length === 0) {
    throw new Error('لا توجد خطة مشاهد صالحة. يرجى تشغيل مرحلة التخطيط (planning) أولاً.');
  }

  const montageDir = path.join(DIRS.montage, project.id);
  if (!fs.existsSync(montageDir)) fs.mkdirSync(montageDir, { recursive: true });

  const rawAssets = listRawAssets();
  const { voiceUrl, audioUrl } = await ensureProjectAudio(project, plan);

  const motionDir = path.join(DIRS.motion, project.id);
  if (fs.existsSync(motionDir)) {
    const { logoUrl } = await prepareProjectVisualAssets(project, plan);
    const isBoth = project.format === 'both';
    fs.writeFileSync(
      path.join(motionDir, 'index.html'),
      generateProMotionHtml(project, plan, { overrideFormat: isBoth ? 'reels' : project.format, logoUrl }),
      'utf-8'
    );
    if (isBoth) {
      fs.writeFileSync(
        path.join(motionDir, 'index-youtube.html'),
        generateProMotionHtml(project, plan, { overrideFormat: 'youtube', logoUrl }),
        'utf-8'
      );
    }
    if (project.stages.motion?.output) {
      project.stages.motion.output.audioUrl = audioUrl;
    }
  }

  const cues =
    Array.isArray(plan.subtitleCues) && plan.subtitleCues.length > 0
      ? plan.subtitleCues
      : buildSubtitleCues(plan.scenes || [], [], 4);

  const srtContent = cues
    .map((c) => `${c.index}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text}\n`)
    .join('\n');

  const srtPath = path.join(montageDir, 'subs.srt');
  fs.writeFileSync(srtPath, srtContent, 'utf-8');

  const videoClips = rawAssets.filter((a) => a.type === 'video');
  const cutPlan = (plan.scenes || []).map((s, idx) => ({
    sceneId: s.id,
    sceneTitle: s.title,
    startSec: s.startSec,
    endSec: s.endSec,
    sourceClip: videoClips[idx % Math.max(1, videoClips.length)]?.name || 'motion-canvas',
  }));
  fs.writeFileSync(path.join(montageDir, 'cut-plan.json'), JSON.stringify(cutPlan, null, 2), 'utf-8');

  appendLog(
    project,
    'montage',
    `تم إنشاء ${cues.length} سطر ترجمة متزامنة في projects/montage/${project.id}/subs.srt`,
    'success'
  );
  return {
    srtUrl: `/projects/montage/${project.id}/subs.srt`,
    voiceUrl,
    audioUrl,
    srtContent,
    cueCount: cues.length,
    cutPlan,
  };
}
