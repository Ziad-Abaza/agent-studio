import fs from 'fs';
import path from 'path';
import { DIRS, appendLog, resolveSafePath } from '../store.js';
import { renderExportVideo, checkFfmpeg } from '../ffmpeg.js';
import { runExportQualityGate } from '../services/qualityGate.js';

export async function runExportAgent(project) {
  appendLog(project, 'export', 'بدأ وكيل التصدير النهائي في التصيير وفحص بوابة الجودة...');
  const ffmpegStatus = await checkFfmpeg();
  if (!ffmpegStatus.available) {
    throw new Error('FFmpeg غير متاح في النظام. تعذر التصدير والتحقق من الجودة.');
  }

  const srtPath = path.join(DIRS.montage, project.id, 'subs.srt');
  const motionHtmlPath = path.join(DIRS.motion, project.id, 'index.html');
  const motionYoutubeHtmlPath = path.join(DIRS.motion, project.id, 'index-youtube.html');
  const wavVoicePath = path.join(DIRS.montage, project.id, 'voice.wav');
  const mp3VoicePath = path.join(DIRS.montage, project.id, 'voice.mp3');
  const generatedVoicePath = fs.existsSync(wavVoicePath) ? wavVoicePath : mp3VoicePath;
  const mixedAudioPath = path.join(DIRS.montage, project.id, 'audio.mp3');
  const targetDuration = Number(project.stages?.planning?.output?.totalDuration || project.targetDuration) || 30;
  const outputs = [];

  if (project.format === 'reels' || project.format === 'both') {
    const reelsOut = path.join(DIRS.exportsReels, `${project.id}-reels.mp4`);
    await renderExportVideo({
      project,
      srtPath,
      motionHtmlPath,
      generatedVoicePath,
      mixedAudioPath,
      format: 'reels',
      outputPath: reelsOut,
    });
    await runExportQualityGate({ project, videoPath: reelsOut, targetDuration });
    outputs.push({
      label: 'Reels / Shorts / TikTok (1080×1920)',
      url: `/exports/reels-1080x1920/${project.id}-reels.mp4`,
      type: 'video',
    });
  }

  if (project.format === 'youtube' || project.format === 'both') {
    const ytOut = path.join(DIRS.exportsYoutube, `${project.id}-youtube.mp4`);
    await renderExportVideo({
      project,
      srtPath,
      motionHtmlPath: fs.existsSync(motionYoutubeHtmlPath) ? motionYoutubeHtmlPath : motionHtmlPath,
      generatedVoicePath,
      mixedAudioPath,
      format: 'youtube',
      outputPath: ytOut,
    });
    await runExportQualityGate({ project, videoPath: ytOut, targetDuration });
    outputs.push({
      label: 'YouTube (1920×1080)',
      url: `/exports/youtube-1920x1080/${project.id}-youtube.mp4`,
      type: 'video',
    });
  }

  const selectedCoverIdx = project.selectedCover || 1;
  const coverPngPath = path.join(DIRS.exportsCovers, `${project.id}-cover-${selectedCoverIdx}.png`);
  if (fs.existsSync(coverPngPath)) {
    outputs.push({
      label: `صورة الغلاف المختار (1280×720 PNG)`,
      url: `/exports/covers/${project.id}-cover-${selectedCoverIdx}.png`,
      type: 'image',
    });
  }

  // Editing bundle containing audio + video/image clips + SRT subtitles
  const bundleDir = path.join(DIRS.exportsCapcut, project.id);
  const clipsDir = path.join(bundleDir, 'clips');
  fs.mkdirSync(clipsDir, { recursive: true });

  if (fs.existsSync(srtPath)) fs.copyFileSync(srtPath, path.join(bundleDir, 'subs.srt'));
  if (fs.existsSync(mixedAudioPath)) fs.copyFileSync(mixedAudioPath, path.join(bundleDir, 'audio.mp3'));
  if (fs.existsSync(generatedVoicePath)) {
    fs.copyFileSync(generatedVoicePath, path.join(bundleDir, path.basename(generatedVoicePath)));
  }

  const usedAssets = new Set(project.selectedAssets || []);
  for (const s of project.stages?.planning?.output?.scenes || []) {
    if (s.assetName) usedAssets.add(path.basename(s.assetName));
  }
  for (const assetName of usedAssets) {
    const abs = resolveSafePath(DIRS.raw, path.basename(assetName));
    if (abs && fs.existsSync(abs) && !fs.statSync(abs).isDirectory()) {
      fs.copyFileSync(abs, path.join(clipsDir, path.basename(abs)));
    }
  }

  const cutPlanPath = path.join(DIRS.montage, project.id, 'cut-plan.json');
  if (fs.existsSync(cutPlanPath)) fs.copyFileSync(cutPlanPath, path.join(bundleDir, 'cut-plan.json'));
  fs.writeFileSync(
    path.join(bundleDir, 'project-summary.json'),
    JSON.stringify(
      {
        id: project.id,
        title: project.title,
        format: project.format,
        totalDuration: targetDuration,
        selectedCover: project.selectedCover,
        scenes: project.stages?.planning?.output?.scenes || [],
      },
      null,
      2
    ),
    'utf-8'
  );

  outputs.push({
    label: 'حزمة المونتاج (الصوت + اللقطات + الترجمة SRT)',
    url: `/exports/capcut-bundle/${project.id}/subs.srt`,
    type: 'bundle',
  });

  appendLog(project, 'export', 'اجتاز التصدير النهائي جميع فحوصات الجودة! الملفات جاهزة في exports/.', 'success');
  return { outputs, ffmpegAvailable: true };
}
