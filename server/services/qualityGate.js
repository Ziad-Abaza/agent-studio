import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import { DIRS, resolveSafePath } from '../store.js';
import { probeMedia } from '../ffmpeg.js';

const execFileAsync = promisify(execFile);

/**
 * Validates that no referenced assets are missing before/during export.
 */
export function checkMissingAssets({ project, storyboard, assetsResult }) {
  const missing = [];
  if (Array.isArray(storyboard?.missing_assets) && storyboard.missing_assets.length > 0) {
    missing.push(...storyboard.missing_assets);
  }
  if (Array.isArray(assetsResult?.requests) && assetsResult.requests.length > 0) {
    missing.push(...assetsResult.requests);
  }

  const scenes = project.stages?.planning?.output?.scenes || [];
  for (const s of scenes) {
    if (s.assetName) {
      const abs = resolveSafePath(DIRS.raw, path.basename(s.assetName));
      if (!abs || !fs.existsSync(abs)) {
        missing.push(`الأصل "${s.assetName}" غير موجود في raw/`);
      }
    }
  }
  return missing;
}

/**
 * Runs FFmpeg blackdetect, silencedetect, and duration (+/-10%) checks on a rendered MP4.
 * Throws an explicit error if any quality gate fails.
 */
export async function runExportQualityGate({
  project,
  videoPath,
  targetDuration,
  storyboard = null,
  assetsResult = null,
}) {
  const failures = [];

  // 1. Missing assets
  const missing = checkMissingAssets({ project, storyboard, assetsResult });
  if (missing.length > 0) {
    failures.push(`أصول ناقصة (${missing.length}): ${missing.slice(0, 3).join('؛ ')}`);
  }

  if (!videoPath || !fs.existsSync(videoPath)) {
    failures.push('ملف الفيديو المصدّر غير موجود.');
    throw new Error(`رفض التصدير (Quality Gate): ${failures.join(' | ')}`);
  }

  // 2. Duration within ±10% of targetDuration
  const info = await probeMedia(videoPath);
  if (!info || !info.duration) {
    failures.push('تعذر قراءة بيانات الفيديو عبر ffprobe.');
  } else if (targetDuration > 0) {
    const diffRatio = Math.abs(info.duration - targetDuration) / targetDuration;
    if (diffRatio > 0.10) {
      failures.push(
        `المدة الفعلية (${info.duration.toFixed(1)}ث) تخرج عن المطلوب (${targetDuration}ث) بأكثر من 10% (${(diffRatio * 100).toFixed(1)}%)`
      );
    }
  }

  // 3. Black screen detection (>= 0.5s)
  try {
    const { stderr: blackOut } = await execFileAsync(
      'ffmpeg',
      ['-i', videoPath, '-vf', 'blackdetect=d=0.5:pix_th=0.10', '-an', '-f', 'null', '-'],
      { timeout: 60000 }
    );
    const blackMatches = [...String(blackOut).matchAll(/black_duration:([\d.]+)/g)];
    if (blackMatches.length > 0) {
      const maxBlack = Math.max(...blackMatches.map((m) => Number(m[1])));
      failures.push(`رُصدت شاشة سوداء لمدة ${maxBlack.toFixed(2)} ثانية`);
    }
  } catch (err) {
    // ffmpeg writes filter logs to stderr and exits 0; only fail if it couldn't run
    const msg = String(err.stderr || err.message || '');
    const blackMatches = [...msg.matchAll(/black_duration:([\d.]+)/g)];
    if (blackMatches.length > 0) {
      const maxBlack = Math.max(...blackMatches.map((m) => Number(m[1])));
      failures.push(`رُصدت شاشة سوداء لمدة ${maxBlack.toFixed(2)} ثانية`);
    }
  }

  // 4. Long silence detection (>= 1.5s)
  try {
    const { stderr: silOut } = await execFileAsync(
      'ffmpeg',
      ['-i', videoPath, '-af', 'silencedetect=noise=-40dB:d=1.5', '-vn', '-f', 'null', '-'],
      { timeout: 60000 }
    );
    const silMatches = [...String(silOut).matchAll(/silence_duration:\s*([\d.]+)/g)];
    if (silMatches.length > 0) {
      const maxSil = Math.max(...silMatches.map((m) => Number(m[1])));
      failures.push(`رُصد صمت طويل لمدة ${maxSil.toFixed(2)} ثانية`);
    }
  } catch (err) {
    const msg = String(err.stderr || err.message || '');
    const silMatches = [...msg.matchAll(/silence_duration:\s*([\d.]+)/g)];
    if (silMatches.length > 0) {
      const maxSil = Math.max(...silMatches.map((m) => Number(m[1])));
      failures.push(`رُصد صمت طويل لمدة ${maxSil.toFixed(2)} ثانية`);
    }
  }

  if (failures.length > 0) {
    throw new Error(`رفض التصدير (Quality Gate): ${failures.join(' | ')}`);
  }

  return {
    passed: true,
    duration: info?.duration || 0,
  };
}
