import { listRawAssets } from '../store.js';

const PROJECT_KEYWORDS = [
  { key: 'coffeeos', patterns: [/coffeeos/i, /coffee/i, /أرابيسك/, /كافيه/, /مطاعم/] },
  { key: 'takyifzone', patterns: [/takyifzone/i, /takyif/i, /تكييف/] },
  { key: 'batu', patterns: [/batu/i, /برج العرب/, /الجامعة/] },
  { key: 'ramssko', patterns: [/ramssko/i, /رامسسكو/, /مختبر/] },
  { key: 'smartcity', patterns: [/smart\s*city/i] },
  { key: 'qivo', patterns: [/qivo/i] },
  { key: 'cemp', patterns: [/cemp/i] },
];

function extractProjectKeys(text = '') {
  const keys = [];
  for (const item of PROJECT_KEYWORDS) {
    if (item.patterns.some((rx) => rx.test(text))) {
      keys.push(item.key);
    }
  }
  return keys;
}

function scoreAssetForQuery(asset, queryText, preferredTypes = []) {
  const haystack = `${asset.name} ${asset.description || ''} ${(asset.tags || []).join(' ')}`.toLowerCase();
  const queryKeys = extractProjectKeys(queryText);
  const assetKeys = extractProjectKeys(haystack);

  // If query names a specific project, only match an asset that also belongs to that project
  if (queryKeys.length > 0) {
    const overlap = queryKeys.filter((k) => assetKeys.includes(k));
    if (overlap.length === 0) return -1;
    return 100 + overlap.length * 25;
  }

  let score = 0;
  if (preferredTypes.includes(asset.assetType)) score += 30;
  const tokens = String(queryText || '')
    .toLowerCase()
    .split(/[\s,،.·\-_/]+/)
    .filter((t) => t.length >= 3);
  for (const tok of tokens) {
    if (haystack.includes(tok)) score += 10;
  }
  return score;
}

/**
 * Deterministic code-based asset matcher (zero LLM calls).
 * Matches each shot/scene to raw assets by assetType, description, and tags.
 * Never uses round-robin and never mixes real portrait with avatar unless explicitly requested.
 */
export function matchAssetsDeterministically({ project, shots = [] }) {
  const allRaw = listRawAssets();
  const selectedSet = Array.isArray(project?.selectedAssets) && project.selectedAssets.length > 0
    ? new Set(project.selectedAssets)
    : null;

  const allowAvatarMix = Boolean(project?.motionSettings?.allowAvatarMix);
  const hasPortrait = allRaw.some(
    (a) => a.type === 'image' && (a.assetType === 'portrait' || a.assetType === 'photo') && (!selectedSet || selectedSet.has(a.name))
  );

  const pool = allRaw.filter((a) => {
    if (a.type !== 'image' && a.type !== 'video') return false;
    // Never use avatar if a real portrait exists (unless user explicitly allows mixing)
    if (a.assetType === 'avatar' && hasPortrait && !allowAvatarMix) return false;
    // Screenshots are always eligible by project tag/description even if not manually checked in selectedAssets
    if (a.assetType === 'screenshot') return true;
    if (selectedSet && !selectedSet.has(a.name)) return false;
    return true;
  });

  const missingAssets = [];
  const assignments = [];
  const totalShots = shots.length;

  for (let i = 0; i < totalShots; i++) {
    const shot = shots[i];
    const narrationKeys = extractProjectKeys(shot.narration || '');
    const contextText = `${shot.text || ''} ${shot.onScreenText || ''} ${shot.title || ''} ${shot.visualDirection || ''}`;
    const queryText = narrationKeys.length > 0
      ? (shot.narration || '')
      : `${shot.narration || ''} ${contextText}`;
    const tpl = shot.template || shot.visualType || 'hero-hook';
    const projectKeys = narrationKeys.length > 0 ? narrationKeys : extractProjectKeys(queryText);

    // Explicit user-assigned asset on this shot/scene takes priority (except excluded avatar)
    if (shot.assetName) {
      const explicit = allRaw.find((a) => a.name === shot.assetName);
      if (explicit && !(explicit.assetType === 'avatar' && hasPortrait && !allowAvatarMix)) {
        assignments.push({
          shotIndex: i,
          assetName: explicit.name,
          assetType: explicit.assetType,
          width: explicit.width,
          height: explicit.height,
          faceFocus: explicit.faceFocus,
          reason: `تعيين صريح للأصل (${explicit.assetType})`,
          useTextTemplate: false,
        });
        continue;
      }
    }

    // 1. Project-specific shot -> MUST match a screenshot for that project, else text template + missing_assets
    if (projectKeys.length > 0 || tpl === 'product-showcase' || tpl === 'screen-guide' || tpl === 'device-mockup') {
      const screenshots = pool.filter((a) => a.assetType === 'screenshot');
      let best = null;
      let bestScore = 0;
      for (const s of screenshots) {
        const sc = scoreAssetForQuery(s, queryText, ['screenshot']);
        if (sc > bestScore) {
          bestScore = sc;
          best = s;
        }
      }

      if (best && bestScore >= 30) {
        assignments.push({
          shotIndex: i,
          assetName: best.name,
          assetType: best.assetType,
          width: best.width,
          height: best.height,
          faceFocus: best.faceFocus,
          reason: `مطابقة لقطة شاشة المشروع (${projectKeys.join(', ') || best.tags?.join(', ')})`,
          useTextTemplate: false,
        });
      } else {
        const missingLabel = projectKeys.length > 0
          ? `لقطة شاشة لمشروع ${projectKeys.join(' / ')}`
          : `لقطة شاشة للمشهد: ${shot.title || shot.onScreenText || i + 1}`;
        if (!missingAssets.includes(missingLabel)) missingAssets.push(missingLabel);
        assignments.push({
          shotIndex: i,
          assetName: '',
          assetType: 'text-template',
          reason: 'لا توجد لقطة شاشة مطابقة — استخدام قالب نصي مصمم وتسجيل الأصل في missing_assets',
          useTextTemplate: true,
        });
      }
      continue;
    }

    // 2. Stat counter -> always use designed animated stat template (no random portrait/avatar)
    if (tpl === 'stat-counter' || tpl === 'stat-number') {
      assignments.push({
        shotIndex: i,
        assetName: '',
        assetType: 'text-template',
        reason: 'مشهد رقم إحصائي — قالب عداد متحرك بدون صورة مشتتة',
        useTextTemplate: true,
      });
      continue;
    }

    // 3. Personal / Hook (first) or CTA (last) -> real portrait only
    if (tpl === 'hero-hook' || tpl === 'cta-outro') {
      const isFirstOrLast = i === 0 || i === totalShots - 1 || shot.sceneIndex === 0 || shot.isLastScene;
      const portrait = pool.find((a) => a.assetType === 'portrait' || a.assetType === 'photo');
      if (isFirstOrLast && portrait) {
        assignments.push({
          shotIndex: i,
          assetName: portrait.name,
          assetType: portrait.assetType,
          width: portrait.width,
          height: portrait.height,
          faceFocus: portrait.faceFocus || { x: 50, y: 18 },
          reason: 'صورة شخصية حقيقية للمشهد التعريفي/الختامي',
          useTextTemplate: false,
        });
        continue;
      }
    }

    // 4. Feature-grid / process-flow / comparison without specific project screenshot -> designed text/card template
    assignments.push({
      shotIndex: i,
      assetName: '',
      assetType: 'text-template',
      reason: 'قالب بطاقات/نصوص مصمم (بدون تكرار عشوائي للصور)',
      useTextTemplate: true,
    });
  }

  return { assignments, missingAssets };
}

export async function runAssetManagerAgent({ project, storyboard }) {
  const shots = storyboard?.shots || [];
  const { assignments, missingAssets } = matchAssetsDeterministically({ project, shots });
  return {
    assets: assignments.map((a) => ({
      shot_id: a.shotIndex,
      path: a.assetName ? `raw/${a.assetName}` : '',
      source: a.assetName ? 'user' : 'text-template',
      license: 'user-owned',
      reason: a.reason,
    })),
    requests: missingAssets,
  };
}
