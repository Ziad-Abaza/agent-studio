import path from 'path';
import fs from 'fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { ROOT_DIR, DIRS } from './store.js';
import { buildSubtitleCues } from './stt.js';

let cachedServeUrl = null;

async function getRemotionBundleUrl() {
  if (cachedServeUrl && fs.existsSync(cachedServeUrl)) {
    return cachedServeUrl;
  }
  const entryPoint = path.join(ROOT_DIR, 'src', 'remotion', 'index.js');
  cachedServeUrl = await bundle({
    entryPoint,
  });
  return cachedServeUrl;
}

function toLocalServerUrl(relOrPublicPath, port) {
  if (!relOrPublicPath || typeof relOrPublicPath !== 'string') return '';
  if (/^https?:\/\//i.test(relOrPublicPath)) return relOrPublicPath;
  const clean = relOrPublicPath.replace(/\\/g, '/').replace(/^\/+/, '');
  return `http://127.0.0.1:${port}/${clean}`;
}

/**
 * Renders a project's scenes, screen recordings, images, captions, and audio
 * into an MP4 file using Remotion (@remotion/bundler + @remotion/renderer).
 */
export async function renderWithRemotion({
  project,
  plan,
  audioPath,
  format = 'reels',
  outputPath,
}) {
  const port = Number(process.env.PORT) || 3847;
  const compositionId = format === 'youtube' ? 'AgentStudioYouTube' : 'AgentStudioReels';
  const fps = Math.min(60, Math.max(15, Number(project.renderSettings?.fps) || 30));
  const totalDuration = Math.max(
    3,
    Number(plan?.totalDuration || project.targetDuration) || 30
  );

  // Resolve scene media URLs (real screen recordings from raw/ or generated images)
  const selectedVideos = (project.selectedAssets || []).filter((f) =>
    /\.(mp4|mov|webm|mkv)$/i.test(f) && fs.existsSync(path.join(DIRS.raw, path.basename(f)))
  );

  const scenes = (plan?.scenes || []).map((s, idx) => {
    let videoUrl = '';
    if (s.assetName && /\.(mp4|mov|webm|mkv)$/i.test(s.assetName)) {
      const safeName = path.basename(s.assetName);
      if (fs.existsSync(path.join(DIRS.raw, safeName))) {
        videoUrl = toLocalServerUrl(`raw/${encodeURIComponent(safeName)}`, port);
      }
    } else if (selectedVideos.length > 0 && (s.visualType === 'product-showcase' || s.visualType === 'device-mockup' || s.visualType === 'hero-hook')) {
      const picked = selectedVideos[idx % selectedVideos.length];
      videoUrl = toLocalServerUrl(`raw/${encodeURIComponent(path.basename(picked))}`, port);
    }

    let imageUrl = '';
    if (s.imageUrl) {
      imageUrl = toLocalServerUrl(s.imageUrl, port);
    } else if (s.resolvedImage && s.resolvedImage.startsWith('./assets/')) {
      imageUrl = toLocalServerUrl(`projects/motion/${project.id}/assets/${path.basename(s.resolvedImage)}`, port);
    } else if (s.assetName && /\.(png|jpe?g|webp|svg)$/i.test(s.assetName)) {
      const safeName = path.basename(s.assetName);
      if (fs.existsSync(path.join(DIRS.raw, safeName))) {
        imageUrl = toLocalServerUrl(`raw/${encodeURIComponent(safeName)}`, port);
      }
    }

    return {
      ...s,
      videoUrl,
      imageUrl,
    };
  });

  const subtitleCues =
    Array.isArray(plan?.subtitleCues) && plan.subtitleCues.length > 0
      ? plan.subtitleCues
      : buildSubtitleCues(scenes, [], 4);

  let logoUrl = '';
  if (project.brand?.logoPath) {
    const absLogo = path.isAbsolute(project.brand.logoPath)
      ? project.brand.logoPath
      : path.join(ROOT_DIR, project.brand.logoPath);
    if (fs.existsSync(absLogo)) {
      const rel = path.relative(ROOT_DIR, absLogo).replace(/\\/g, '/');
      if (!rel.startsWith('..')) {
        logoUrl = toLocalServerUrl(rel, port);
      }
    }
  }

  let audioUrl = '';
  if (audioPath && fs.existsSync(audioPath)) {
    const relAudio = path.relative(ROOT_DIR, audioPath).replace(/\\/g, '/');
    if (!relAudio.startsWith('..')) {
      audioUrl = toLocalServerUrl(relAudio, port);
    }
  }

  const inputProps = {
    title: project.title || 'Agent Studio',
    channelName: project.brand?.channelName || 'Agent Studio',
    ctaText: project.brand?.cta || 'تابعنا للمزيد من المحتوى',
    logoUrl,
    audioUrl,
    totalDuration,
    fps,
    colors: project.brand?.colors || {
      primary: '#0F172A',
      secondary: '#1E293B',
      accent: '#38BDF8',
      textPrimary: '#F8FAFC',
      textSecondary: '#94A3B8',
      warning: '#F43F5E',
    },
    fonts: project.brand?.fonts || { arabic: 'Cairo', latin: 'JetBrains Mono' },
    motionSettings: project.motionSettings || {},
    renderSettings: project.renderSettings || {},
    scenes,
    subtitleCues,
  };

  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

function findLocalBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || undefined;
}

  const serveUrl = await getRemotionBundleUrl();
  const browserExecutable = findLocalBrowser();
  const browserOpts = browserExecutable
    ? { browserExecutable, chromeMode: 'chrome-for-testing' }
    : {};

  const composition = await selectComposition({
    serveUrl,
    id: compositionId,
    inputProps,
    ...browserOpts,
  });

  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: outputPath,
    inputProps,
    ...browserOpts,
  });

  return outputPath;
}
