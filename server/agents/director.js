import { appendLog } from '../store.js';
import { matchAssetsDeterministically } from './assetManager.js';
import { ensureProjectAudio } from '../services/audioPipeline.js';

/**
 * Splits a scene (typically 8–11s) into 2–4s shots aligned to speech subtitleCues.
 * Keeps narration cues synchronized and ensures visual changes every 2–4 seconds.
 */
export function buildSubShotsForScene(scene, sceneIndex, totalScenes, subtitleCues = []) {
  const start = Number(scene.startSec) || 0;
  const end = Math.max(start + 2, Number(scene.endSec) || start + 4);
  const dur = end - start;
  const isLastScene = sceneIndex === totalScenes - 1;

  // Gather cues falling within this scene
  const sceneCues = (subtitleCues || []).filter((c) => {
    const cs = Number(c.start ?? 0);
    return cs >= start - 0.15 && cs < end - 0.15;
  });

  // Target 2.5 - 3.8s per shot
  const numShots = dur <= 4.5 ? 1 : Math.max(2, Math.min(4, Math.round(dur / 3.2)));
  const boundaries = [start];

  if (numShots > 1) {
    for (let k = 1; k < numShots; k++) {
      const ideal = start + (dur * k) / numShots;
      // Snap to nearest cue boundary if within 1.1s
      let snapped = ideal;
      let bestDist = 1.1;
      for (const c of sceneCues) {
        const cStart = Number(c.start ?? 0);
        if (cStart > boundaries[boundaries.length - 1] + 1.6 && cStart < end - 1.5) {
          const dist = Math.abs(cStart - ideal);
          if (dist < bestDist) {
            bestDist = dist;
            snapped = cStart;
          }
        }
      }
      boundaries.push(Number(snapped.toFixed(2)));
    }
  }
  boundaries.push(end);

  const subShots = [];
  for (let sIdx = 0; sIdx < boundaries.length - 1; sIdx++) {
    const shotStart = boundaries[sIdx];
    const shotEnd = boundaries[sIdx + 1];
    const cuesInShot = sceneCues.filter((c) => {
      const cs = Number(c.start ?? 0);
      return cs >= shotStart - 0.1 && cs < shotEnd - 0.05;
    });
    const shotNarration = cuesInShot.map((c) => c.text).join(' ').trim() || scene.narration || '';

    // Alternate zoom direction & focus per sub-shot for dynamic 2-4s visual beats
    const zoomPresets = [
      { fromScale: 1.0, toScale: 1.08, focusX: 50, focusY: 35 },
      { fromScale: 1.04, toScale: 1.14, focusX: 35, focusY: 45 },
      { fromScale: 1.1, toScale: 1.02, focusX: 65, focusY: 40 },
      { fromScale: 1.0, toScale: 1.12, focusX: 50, focusY: 55 },
    ];
    const z = zoomPresets[(sceneIndex + sIdx) % zoomPresets.length];

    // Parse statPrefix / statValue / statSuffix if this is a stat scene
    let statPrefix = scene.statPrefix ?? '';
    let statValue = scene.statValue ?? null;
    let statSuffix = scene.statSuffix ?? '';
    let cleanHeadline = scene.onScreenText || '';

    if ((scene.visualType === 'stat-counter' || scene.visualType === 'stat-number') && scene.statNumber != null) {
      const raw = String(scene.statNumber).trim();
      const plusInHeadline = /\+\s*\d+/.test(cleanHeadline);
      const m = raw.match(/^([+<>~]?)(\d+(?:\.\d+)?)(.*)$/);
      if (m) {
        statPrefix = statPrefix || m[1] || (plusInHeadline ? '+' : '');
        statValue = statValue ?? Number(m[2]);
        statSuffix = statSuffix || m[3] || '';
        // Remove duplicated number from headline so it's shown once, big & animated
        cleanHeadline = cleanHeadline
          .replace(new RegExp(`[+<>~]?\\s*${m[2]}\\s*`, 'g'), ' ')
          .replace(/\s+/g, ' ')
          .trim();
      }
    }

    subShots.push({
      id: `${scene.id ?? sceneIndex + 1}-${sIdx + 1}`,
      sceneId: scene.id ?? sceneIndex + 1,
      sceneIndex,
      subShotIndex: sIdx,
      isLastScene,
      title: scene.title,
      startSec: shotStart,
      endSec: shotEnd,
      narration: shotNarration,
      onScreenText: cleanHeadline,
      visualType: scene.visualType || 'hero-hook',
      template: scene.template || scene.visualType || 'hero-hook',
      visualDirection: scene.visualDirection || '',
      statNumber: scene.statNumber ?? null,
      statPrefix,
      statValue,
      statSuffix,
      beforeText: scene.beforeText,
      afterText: scene.afterText,
      assetName: scene.assetName || '',
      zoom: z,
    });
  }

  return subShots;
}

export async function runDirectorAgent(projectOrCtx) {
  const project = projectOrCtx?.project || projectOrCtx;
  if (!project) throw new Error('Project is required for director stage.');

  const plan = project.stages?.planning?.output;
  if (!plan || !Array.isArray(plan.scenes) || plan.scenes.length === 0) {
    throw new Error('لا توجد خطة مشاهد صالحة. يرجى تشغيل مرحلة التخطيط (planning) أولاً.');
  }

  appendLog(project, 'director', 'بدأ المخرج البصري في تجهيز التوقيت الصوتي وتقسيم المشاهد إلى لقطات (2-4 ثوانٍ)...');

  if (!Array.isArray(plan.subtitleCues) || plan.subtitleCues.length === 0) {
    await ensureProjectAudio(project, plan);
  }

  const subtitleCues = Array.isArray(plan.subtitleCues) ? plan.subtitleCues : [];
  const allShots = [];
  for (let i = 0; i < plan.scenes.length; i++) {
    const subShots = buildSubShotsForScene(plan.scenes[i], i, plan.scenes.length, subtitleCues);
    allShots.push(...subShots);
  }

  const { assignments, missingAssets } = matchAssetsDeterministically({
    project,
    shots: allShots,
  });

  const directedShots = allShots.map((shot, idx) => {
    const match = assignments[idx] || {};
    const isPortrait = match.assetType === 'portrait' || match.assetType === 'photo';
    const isScreenshot = match.assetType === 'screenshot';
    const prevShot = idx > 0 ? allShots[idx - 1] : null;
    const prevMatch = idx > 0 ? assignments[idx - 1] : null;
    const sameScene = Boolean(prevShot && prevShot.sceneId === shot.sceneId);
    const sameAsset = Boolean(prevMatch && prevMatch.assetName === match.assetName);

    // Smoothly chain Ken Burns scale & focus across consecutive sub-shots of the same asset
    const portraitKeyframes = [
      { scale: 1.0, fx: 50, fy: 18 },
      { scale: 1.05, fx: 50, fy: 20 },
      { scale: 1.09, fx: 48, fy: 18 },
      { scale: 1.04, fx: 52, fy: 18 },
    ];
    const screenshotKeyframes = [
      { scale: 1.0, fx: 50, fy: 35 },
      { scale: 1.24, fx: 35, fy: 40 },
      { scale: 1.3, fx: 65, fy: 52 },
      { scale: 1.15, fx: 50, fy: 45 },
    ];

    const kf = isScreenshot ? screenshotKeyframes : portraitKeyframes;
    const kStart = sameAsset ? kf[shot.subShotIndex % kf.length] : kf[0];
    const kEnd = kf[(shot.subShotIndex + 1) % kf.length];

    return {
      ...shot,
      assetName: match.assetName || '',
      assetType: match.assetType || 'text-template',
      assetWidth: match.width || null,
      assetHeight: match.height || null,
      assetReason: match.reason || '',
      useTextTemplate: Boolean(match.useTextTemplate),
      isContinuation: sameScene && sameAsset,
      crop: isPortrait
        ? {
            fit: 'cover',
            position: `${match.faceFocus?.x ?? 50}% ${match.faceFocus?.y ?? 18}%`,
          }
        : isScreenshot
          ? {
              fit: 'contain',
              position: '50% 50%',
            }
          : undefined,
      zoom: {
        fromScale: kStart.scale,
        toScale: kEnd.scale,
        fromFocusX: kStart.fx,
        toFocusX: kEnd.fx,
        fromFocusY: kStart.fy,
        toFocusY: kEnd.fy,
        focusX: kEnd.fx,
        focusY: kEnd.fy,
      },
    };
  });

  plan.shots = directedShots;
  plan.missing_assets = missingAssets;

  appendLog(
    project,
    'director',
    `أتم المخرج البصري تقسيم ${plan.scenes.length} مشاهد إلى ${directedShots.length} لقطة (2-4ث) — أصول ناقصة: ${missingAssets.length}.`,
    missingAssets.length > 0 ? 'warn' : 'success'
  );

  return {
    shots: directedShots,
    missing_assets: missingAssets,
    shotCount: directedShots.length,
  };
}
