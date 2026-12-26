import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import { DIRS, resolveSafePath, sanitizeHexColor } from './store.js';
import { renderHtmlToVideo } from './renderer.js';
import { renderWithRemotion } from './remotionRenderer.js';

const execFileAsync = promisify(execFile);

export async function checkFfmpeg() {
  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-version']);
    return { available: true, version: stdout.split('\n')[0].trim() };
  } catch {
    return { available: false, version: null };
  }
}

export async function probeMedia(filePath) {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      filePath,
    ]);
    const data = JSON.parse(stdout);
    const videoStream = data.streams?.find((s) => s.codec_type === 'video');
    const audioStream = data.streams?.find((s) => s.codec_type === 'audio');
    return {
      duration: Number(data.format?.duration || 0),
      width: videoStream?.width || null,
      height: videoStream?.height || null,
      hasAudio: Boolean(audioStream),
    };
  } catch {
    return null;
  }
}

/**
 * Generates an MP4 export using FFmpeg:
 * - If raw video clips exist in `raw/` (or selectedAssets), composes them with burned SRT subtitles.
 * - Otherwise renders the Motion Graphics HTML (`projects/motion/<id>/index.html`) frame-by-frame via headless Chrome/Edge + FFmpeg.
 * - Uses user-uploaded audio if present, otherwise uses generated Arabic TTS voiceover (`projects/montage/<id>/voice.mp3`).
 */
export async function renderExportVideo({
  project,
  srtPath,
  motionHtmlPath,
  generatedVoicePath,
  mixedAudioPath,
  format = 'reels', // 'reels' | 'youtube'
  outputPath,
}) {
  const isReels = format === 'reels';
  const width = isReels ? 1080 : 1920;
  const height = isReels ? 1920 : 1080;
  const duration = Math.min(600, Math.max(5, Number(project.stages?.planning?.output?.totalDuration || project.targetDuration) || 30));
  const bgHex = sanitizeHexColor(project.brand?.colors?.primary, '#0F172A').replace('#', '0x');
  const fps = Math.min(60, Math.max(1, Number(project.renderSettings?.fps) || 24));
  const burnSubtitles = project.renderSettings?.burnSubtitles !== false;

  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  // Find raw video & audio (only use selectedAssets unless project is explicitly in montage mode)
  const rawFiles = fs.existsSync(DIRS.raw) ? fs.readdirSync(DIRS.raw) : [];
  const selected = project.selectedAssets?.length
    ? project.selectedAssets
    : (project.mode === 'montage' ? rawFiles : []);

  const videoClipName = project.mode !== 'motion'
    ? selected.find((f) => {
        if (!/\.(mp4|mov|webm|mkv)$/i.test(f)) return false;
        const p = resolveSafePath(DIRS.raw, path.basename(f));
        return Boolean(p && fs.existsSync(p));
      })
    : null;
  const videoClip = videoClipName ? resolveSafePath(DIRS.raw, path.basename(videoClipName)) : null;

  const rawVoiceName = selected.find((f) => {
    if (!/\.(mp3|wav|m4a|aac)$/i.test(f)) return false;
    const p = resolveSafePath(DIRS.raw, path.basename(f));
    return Boolean(p && fs.existsSync(p));
  }) || null;
  const rawVoicePath = rawVoiceName ? resolveSafePath(DIRS.raw, path.basename(rawVoiceName)) : null;

  const audioPath =
    mixedAudioPath && fs.existsSync(mixedAudioPath)
      ? mixedAudioPath
      : rawVoicePath || (generatedVoicePath && fs.existsSync(generatedVoicePath) ? generatedVoicePath : null);

  // Render with Remotion (React compositions + real screen recordings + synced captions)
  if (project.mode !== 'montage' && project.motionSettings?.engine !== 'html') {
    const plan = project.stages?.planning?.output || { totalDuration: duration, scenes: [] };
    return renderWithRemotion({
      project,
      plan,
      audioPath,
      format,
      outputPath,
    });
  }

  // Fallback: render Motion Graphics HTML via headless Chrome/Edge + FFmpeg
  if (!videoClip && motionHtmlPath && fs.existsSync(motionHtmlPath)) {
    return renderHtmlToVideo({
      htmlPath: motionHtmlPath,
      width,
      height,
      duration,
      fps,
      audioPath,
      outputPath,
    });
  }

  const args = ['-y'];

  if (videoClip) {
    args.push('-i', videoClip);
  } else {
    args.push('-f', 'lavfi', '-i', `color=c=${bgHex}:s=${width}x${height}:r=30:d=${duration}`);
  }

  if (audioPath) {
    args.push('-i', audioPath);
  } else {
    args.push('-f', 'lavfi', '-i', `anullsrc=channel_layout=stereo:sample_rate=44100:d=${duration}`);
  }

  // Video filter chain: scale/pad + optional subtitles
  const vfParts = [
    `scale=${width}:${height}:force_original_aspect_ratio=decrease`,
    `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=${bgHex}`,
    'fps=30',
  ];

  if (burnSubtitles && srtPath && fs.existsSync(srtPath)) {
    const escapedSrt = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:');
    // libass uses a 288px virtual height by default unless PlayResY is set, so MarginV must be scaled to 288
    const marginV = isReels ? 42 : 24;
    const fontSize = isReels ? 14 : 16;
    vfParts.push(
      `subtitles='${escapedSrt}':force_style='Alignment=2,FontName=Cairo,FontSize=${fontSize},PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,MarginV=${marginV}'`
    );
  }

  args.push('-vf', vfParts.join(','));
  const alreadyNormalized = Boolean(mixedAudioPath && audioPath === mixedAudioPath);
  if (audioPath && !alreadyNormalized) {
    args.push('-af', 'loudnorm=I=-14:TP=-1.5:LRA=11');
  }
  args.push(
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '20',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    '-t', String(duration),
    outputPath
  );

  await execFileAsync('ffmpeg', args, { timeout: 180000 });
  return outputPath;
}
