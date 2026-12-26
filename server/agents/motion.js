import fs from 'fs';
import path from 'path';
import { DIRS, appendLog } from '../store.js';
import { prepareProjectVisualAssets, generateProMotionHtml } from '../motionEngine.js';
import { ensureProjectAudio } from '../services/audioPipeline.js';

export async function runMotionAgent(project) {
  appendLog(project, 'motion', 'بدأ وكيل الموشن جرافيك في تجهيز الصور، الصوت، والمشاهد التفاعلية...');
  const plan = project.stages?.planning?.output;
  if (!plan || !Array.isArray(plan.scenes) || plan.scenes.length === 0) {
    throw new Error('لا توجد خطة مشاهد صالحة. يرجى تشغيل مرحلة التخطيط (planning) أولاً.');
  }

  const motionDir = path.join(DIRS.motion, project.id);
  if (!fs.existsSync(motionDir)) fs.mkdirSync(motionDir, { recursive: true });

  const { logoUrl, scenes: visualScenes } = await prepareProjectVisualAssets(project, plan, (msg) =>
    appendLog(project, 'motion', msg, 'info')
  );
  plan.scenes = visualScenes;

  const { audioUrl } = await ensureProjectAudio(project, plan);
  if (project.stages.planning.output) {
    project.stages.planning.output.scenes = plan.scenes;
    project.stages.planning.output.totalDuration = plan.totalDuration;
  }

  const isBoth = project.format === 'both';
  const html = generateProMotionHtml(project, plan, {
    overrideFormat: isBoth ? 'reels' : project.format,
    logoUrl,
  });
  fs.writeFileSync(path.join(motionDir, 'index.html'), html, 'utf-8');

  if (isBoth) {
    const ytHtml = generateProMotionHtml(project, plan, {
      overrideFormat: 'youtube',
      logoUrl,
    });
    fs.writeFileSync(path.join(motionDir, 'index-youtube.html'), ytHtml, 'utf-8');
  }

  appendLog(
    project,
    'motion',
    `تم توليد مشروع الموشن جرافيك بالصور والصوت في projects/motion/${project.id}/index.html`,
    'success'
  );
  return {
    previewUrl: `/projects/motion/${project.id}/index.html`,
    youtubePreviewUrl: isBoth ? `/projects/motion/${project.id}/index-youtube.html` : null,
    audioUrl,
    sceneCount: plan.scenes?.length || 0,
    resolution: project.format === 'youtube' ? '1920×1080' : isBoth ? '1080×1920 + 1920×1080' : '1080×1920',
    fps: Number(project.renderSettings?.fps) || 30,
  };
}
