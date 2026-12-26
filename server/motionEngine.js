import fs from 'fs';
import path from 'path';
import {
  getMotionAssetsDir,
  syncLogoToAssets,
  syncRawImageToAssets,
} from './media.js';
import { buildSubtitleCues } from './stt.js';
import { matchAssetsDeterministically } from './agents/assetManager.js';

/**
 * Ensures every scene/shot has a matched local relative visual asset (`./assets/...`)
 * using deterministic metadata matching (no round-robin, no avatar fallback).
 */
export async function prepareProjectVisualAssets(project, plan, onLog = null) {
  const assetsDir = getMotionAssetsDir(project.id);
  const logoUrl = syncLogoToAssets(project, assetsDir);

  const scenes = plan.scenes || [];
  const { assignments, missingAssets } = matchAssetsDeterministically({
    project,
    shots: scenes.map((s, idx) => ({ ...s, sceneIndex: idx, isLastScene: idx === scenes.length - 1 })),
  });

  const enrichedScenes = scenes.map((orig, i) => {
    const s = { ...orig };
    const match = assignments[i] || {};
    if (match.assetName) {
      const rel = syncRawImageToAssets(match.assetName, assetsDir);
      if (rel) {
        s.assetName = match.assetName;
        s.assetType = match.assetType;
        s.assetWidth = match.width;
        s.assetHeight = match.height;
        s.assetReason = match.reason;
        s.resolvedImage = rel;
        s.imageUrl = `/projects/motion/${project.id}/assets/${path.basename(rel)}`;
      }
    } else {
      s.assetName = '';
      s.assetType = 'text-template';
      s.useTextTemplate = true;
      s.resolvedImage = '';
      s.imageUrl = '';
      s.assetReason = match.reason || '';
    }
    return s;
  });

  if (Array.isArray(plan.shots)) {
    for (const shot of plan.shots) {
      if (shot.assetName) {
        const rel = syncRawImageToAssets(shot.assetName, assetsDir);
        if (rel) {
          shot.resolvedImage = rel;
          shot.imageUrl = `/projects/motion/${project.id}/assets/${path.basename(rel)}`;
        }
      }
    }
  }

  plan.missing_assets = missingAssets;
  if (missingAssets.length > 0) {
    onLog?.(`أصول مفقودة مسجلة في missing_assets: ${missingAssets.join('، ')}`);
  }

  return { logoUrl, scenes: enrichedScenes };
}

/**
 * Generates a rich, multi-layout promotional Motion Graphics HTML file
 * with deterministic frame-sync (`window.__renderFrameAt`, `window.__setStageSize`)
 * and live UI iframe sync (`SEEK`, `TOGGLE`, `TIMEUPDATE`).
 */
export function generateProMotionHtml(project, plan, { overrideFormat = null, logoUrl = '' } = {}) {
  const effectiveFormat = overrideFormat || (project.format === 'both' ? 'reels' : project.format);
  const isYoutube = effectiveFormat === 'youtube';
  const width = isYoutube ? 1920 : 1080;
  const height = isYoutube ? 1080 : 1920;

  const colors = project.brand?.colors || {
    primary: '#0F172A',
    secondary: '#1E293B',
    accent: '#38BDF8',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    warning: '#F43F5E',
  };

  const scenesJson = JSON.stringify(plan.scenes || []);
  const subtitleCues = Array.isArray(plan.subtitleCues) && plan.subtitleCues.length > 0
    ? plan.subtitleCues
    : buildSubtitleCues(plan.scenes || [], [], 4);
  const cuesJson = JSON.stringify(subtitleCues);
  const channelName = project.brand?.channelName || 'Agent Studio';
  const ctaText = project.brand?.cta || 'تابعنا للمزيد من المحتوى';
  const totalDuration = Math.max(5, Number(plan.totalDuration || project.targetDuration) || 45);
  const arFont = project.brand?.fonts?.arabic || 'Cairo';
  const latinFont = project.brand?.fonts?.latin || 'JetBrains Mono';

  const ms = project.motionSettings || {};
  const theme = ms.theme || 'kinetic';
  const speedSec = ms.animationSpeed === 'fast' ? 0.25 : ms.animationSpeed === 'slow' ? 0.7 : 0.42;
  const showProgressBar = ms.showProgressBar !== false;
  const showSceneBadge = ms.showSceneBadge !== false;
  const showLogo = project.renderSettings?.showLogo !== false;
  const burnSubtitles = project.renderSettings?.burnSubtitles !== false;
  const isMinimal = theme === 'minimal';
  const isBold = theme === 'bold';

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${(project.title || 'Motion Graphics').replace(/</g, '&lt;')} — Motion Graphics</title>
  <link href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(arFont)}:wght@600;700;800;900&family=Cairo:wght@600;700;800;900&family=JetBrains+Mono:wght@600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%;
      background: ${colors.primary};
      color: ${colors.textPrimary};
      font-family: '${arFont}', 'Cairo', sans-serif;
      overflow: hidden;
      display: flex; align-items: center; justify-content: center;
    }
    .stage {
      position: relative;
      width: ${width}px;
      height: ${height}px;
      transform-origin: center center;
      background: ${
        isMinimal
          ? colors.primary
          : isBold
            ? `linear-gradient(155deg, ${colors.primary} 0%, ${colors.secondary} 65%, ${colors.primary} 100%)`
            : `radial-gradient(circle at 25% 18%, ${colors.secondary} 0%, ${colors.primary} 72%)`
      };
      overflow: hidden;
    }
    .bg-photo {
      position: absolute; inset: -40px;
      width: calc(100% + 80px); height: calc(100% + 80px);
      object-fit: cover;
      opacity: 0.22;
      filter: saturate(1.15) contrast(1.05);
      transform-origin: center center;
      z-index: 1;
      pointer-events: none;
    }
    .bg-scrim {
      position: absolute; inset: 0;
      background: radial-gradient(circle at 50% 42%, ${colors.primary}55 0%, ${colors.primary}DD 75%, ${colors.primary}FA 100%);
      z-index: 2;
      pointer-events: none;
    }
    .grid-bg {
      display: ${isMinimal ? 'none' : 'block'};
      position: absolute; inset: 0;
      background-image:
        linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px);
      background-size: 68px 68px;
      z-index: 3;
      pointer-events: none;
    }
    .orb {
      display: ${isMinimal ? 'none' : 'block'};
      position: absolute;
      width: 560px; height: 560px; border-radius: 50%;
      background: ${colors.accent};
      opacity: 0.16; filter: blur(120px);
      top: 10%; right: -140px;
      z-index: 3; pointer-events: none;
    }
    .orb-2 {
      display: ${isMinimal ? 'none' : 'block'};
      position: absolute;
      width: 440px; height: 440px; border-radius: 50%;
      background: ${colors.warning || colors.accent};
      opacity: 0.10; filter: blur(120px);
      bottom: 12%; left: -120px;
      z-index: 3; pointer-events: none;
    }
    .brand-bar {
      position: absolute;
      top: ${isYoutube ? '44px' : '64px'};
      right: ${isYoutube ? '64px' : '56px'};
      left: ${isYoutube ? '64px' : '56px'};
      display: flex; align-items: center; justify-content: space-between;
      z-index: 25;
    }
    .brand-pill {
      display: ${showLogo ? 'inline-flex' : 'none'};
      align-items: center; gap: 14px;
      padding: 12px 26px;
      border-radius: 999px;
      background: rgba(15,23,42,0.55);
      border: 1.5px solid rgba(255,255,255,0.14);
      font-size: ${isYoutube ? '24px' : '28px'};
      font-weight: 800;
      backdrop-filter: blur(14px);
    }
    .brand-logo-img {
      width: 40px; height: 40px; border-radius: 10px;
      object-fit: contain;
    }
    .brand-dot {
      width: 14px; height: 14px; border-radius: 50%;
      background: ${colors.accent};
      box-shadow: 0 0 22px ${colors.accent};
    }
    .scene-counter {
      font-family: '${latinFont}', monospace;
      font-size: ${isYoutube ? '22px' : '26px'};
      font-weight: 700;
      color: ${colors.textSecondary};
      background: rgba(15,23,42,0.5);
      padding: 10px 20px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.1);
    }

    .scene-layer {
      position: absolute; inset: 0;
      display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      padding: ${isYoutube ? '110px 100px 160px' : '150px 64px 370px'};
      z-index: 15;
      text-align: center;
      will-change: transform, opacity;
    }

    .badge {
      display: ${showSceneBadge ? 'inline-flex' : 'none'};
      align-items: center; gap: 10px;
      padding: 10px 28px;
      border-radius: 999px;
      background: ${colors.accent}22;
      border: 2px solid ${colors.accent};
      color: ${colors.accent};
      font-size: ${isYoutube ? '24px' : '28px'};
      font-weight: 800;
      margin-bottom: ${isYoutube ? '24px' : '32px'};
      box-shadow: 0 0 30px ${colors.accent}25;
    }

    .headline {
      font-size: ${isBold ? (isYoutube ? '78px' : '88px') : isYoutube ? '68px' : '78px'};
      font-weight: 900;
      line-height: 1.24;
      margin-bottom: ${isYoutube ? '28px' : '36px'};
      text-shadow: 0 14px 40px rgba(0,0,0,0.55);
      max-width: ${isYoutube ? '1200px' : '940px'};
    }

    /* Layout: Hero Hook */
    .hero-showcase {
      position: relative;
      width: ${isYoutube ? '780px' : '860px'};
      height: ${isYoutube ? '380px' : '560px'};
      border-radius: 36px;
      overflow: hidden;
      border: 2px solid ${colors.accent}55;
      box-shadow: 0 35px 90px rgba(0,0,0,0.55);
    }
    .hero-showcase img {
      width: 100%; height: 100%; object-fit: cover;
    }
    .hero-showcase-overlay {
      position: absolute; inset: 0;
      background: linear-gradient(180deg, transparent 35%, ${colors.primary}EE 100%);
      display: flex; align-items: flex-end; padding: 36px; text-align: right;
    }

    /* Layout: Product Showcase / Split */
    .showcase-grid {
      display: flex;
      flex-direction: ${isYoutube ? 'row' : 'column'};
      align-items: center; justify-content: center;
      gap: ${isYoutube ? '48px' : '32px'};
      width: 100%;
      max-width: ${isYoutube ? '1500px' : '920px'};
    }
    .device-frame {
      position: relative;
      width: ${isYoutube ? '560px' : '640px'};
      height: ${isYoutube ? '420px' : '520px'};
      border-radius: 36px;
      padding: 14px;
      background: linear-gradient(145deg, rgba(255,255,255,0.16), rgba(255,255,255,0.03));
      border: 2px solid ${colors.accent}66;
      box-shadow: 0 35px 80px rgba(0,0,0,0.55), 0 0 60px ${colors.accent}22;
      flex-shrink: 0;
    }
    .device-frame img {
      width: 100%; height: 100%; object-fit: cover; border-radius: 24px;
    }
    .info-card {
      flex: 1;
      padding: 40px;
      border-radius: 32px;
      background: linear-gradient(145deg, rgba(255,255,255,0.09), rgba(255,255,255,0.03));
      border: 1.5px solid rgba(255,255,255,0.16);
      backdrop-filter: blur(18px);
      text-align: right;
      box-shadow: 0 24px 60px rgba(0,0,0,0.4);
    }

    /* Layout: Stat Counter */
    .stat-wrap {
      display: flex;
      flex-direction: ${isYoutube ? 'row' : 'column'};
      align-items: center; justify-content: center;
      gap: 40px;
      padding: 48px;
      border-radius: 40px;
      background: linear-gradient(145deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02));
      border: 2px solid ${colors.accent}55;
      backdrop-filter: blur(20px);
      width: ${isYoutube ? '1100px' : '880px'};
      box-shadow: 0 30px 80px rgba(0,0,0,0.5);
    }
    .stat-ring {
      position: relative;
      width: 240px; height: 240px;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .stat-ring svg { position: absolute; inset: 0; transform: rotate(-90deg); }
    .stat-val {
      font-family: '${latinFont}', monospace;
      font-size: 76px; font-weight: 800;
      color: ${colors.accent};
      text-shadow: 0 0 36px ${colors.accent}66;
    }

    /* Layout: Before / After */
    .ba-grid {
      display: grid;
      grid-template-columns: ${isYoutube ? '1fr 1fr' : '1fr'};
      gap: 28px;
      width: ${isYoutube ? '1280px' : '880px'};
    }
    .ba-box {
      padding: 40px; border-radius: 32px;
      text-align: right; backdrop-filter: blur(18px);
      display: flex; flex-direction: column; gap: 16px;
    }
    .ba-before {
      background: rgba(244,63,94,0.12);
      border: 2px solid ${colors.warning || '#F43F5E'}88;
    }
    .ba-after {
      background: ${colors.accent}18;
      border: 2px solid ${colors.accent};
      box-shadow: 0 20px 60px ${colors.accent}25;
    }
    .ba-tag {
      display: inline-block; align-self: flex-start;
      padding: 6px 18px; border-radius: 999px;
      font-size: 24px; font-weight: 800;
    }

    /* Layout: Process Flow / Feature Grid */
    .steps-grid {
      display: grid;
      grid-template-columns: ${isYoutube ? 'repeat(3, 1fr)' : '1fr'};
      gap: 22px;
      width: ${isYoutube ? '1380px' : '880px'};
    }
    .step-card {
      padding: 30px 34px;
      border-radius: 28px;
      background: rgba(255,255,255,0.06);
      border: 1.5px solid rgba(255,255,255,0.14);
      display: flex; align-items: center; gap: 24px;
      text-align: right;
    }
    .step-num {
      width: 68px; height: 68px; border-radius: 20px;
      background: ${colors.accent}25; border: 2px solid ${colors.accent};
      color: ${colors.accent};
      font-family: '${latinFont}', monospace;
      font-size: 32px; font-weight: 800;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }

    /* Layout: CTA Outro */
    .cta-box {
      padding: 56px 48px;
      border-radius: 42px;
      background: linear-gradient(145deg, ${colors.accent}24, rgba(255,255,255,0.04));
      border: 2px solid ${colors.accent};
      box-shadow: 0 30px 90px ${colors.accent}30;
      width: ${isYoutube ? '1000px' : '860px'};
      display: flex; flex-direction: column; align-items: center; gap: 28px;
    }
    .cta-btn {
      padding: 22px 54px;
      border-radius: 999px;
      background: ${colors.accent};
      color: ${colors.primary};
      font-size: 38px; font-weight: 900;
      box-shadow: 0 12px 40px ${colors.accent}66;
    }

    .desc-text {
      font-size: ${isYoutube ? '30px' : '35px'};
      font-weight: 700;
      line-height: 1.48;
      color: ${colors.textPrimary};
    }
    .sub-text {
      font-size: ${isYoutube ? '24px' : '28px'};
      color: ${colors.textSecondary};
      line-height: 1.45;
    }

    .captions-wrap {
      position: absolute;
      bottom: ${isYoutube ? '72px' : '280px'};
      left: ${isYoutube ? '120px' : '72px'}; right: ${isYoutube ? '120px' : '72px'};
      display: flex; flex-wrap: wrap; justify-content: center; gap: 10px 14px;
      z-index: 35;
    }
    .captions-wrap.hidden { display: none; }
    .word {
      font-size: ${isYoutube ? '42px' : '48px'};
      font-weight: 900;
      color: #ffffff;
      padding: 4px 12px;
      border-radius: 14px;
      text-shadow: 0 4px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000;
    }
    .word.active {
      color: ${colors.primary};
      background: ${colors.accent};
      text-shadow: none;
      transform: scale(1.1);
    }

    .progress-track {
      display: ${showProgressBar ? 'block' : 'none'};
      position: absolute; bottom: 0; left: 0; right: 0; height: 10px;
      background: rgba(255,255,255,0.12); z-index: 40;
    }
    .progress-fill {
      height: 100%; width: 0%;
      background: linear-gradient(90deg, ${colors.accent}, ${colors.warning || colors.accent});
    }
  </style>
</head>
<body>
  <div class="stage" id="stage">
    <img class="bg-photo" id="bgPhoto" src="" alt="" style="display:none" />
    <div class="bg-scrim"></div>
    <div class="grid-bg" id="gridBg"></div>
    <div class="orb" id="orb1"></div>
    <div class="orb-2" id="orb2"></div>

    <div class="brand-bar">
      <div class="brand-pill">
        ${logoUrl ? `<img class="brand-logo-img" src="${logoUrl}" alt="logo" />` : '<span class="brand-dot"></span>'}
        <span>${channelName}</span>
      </div>
      <div class="scene-counter" id="sceneCounter">01 / 01</div>
    </div>

    <div class="scene-layer" id="sceneLayer"></div>

    <div class="captions-wrap ${burnSubtitles ? '' : 'hidden'}" id="captions"></div>

    <div class="progress-track">
      <div class="progress-fill" id="progressFill"></div>
    </div>
  </div>

  <script>
    const SCENES = ${scenesJson};
    const CUES = ${cuesJson};
    const TOTAL_DURATION = ${totalDuration};
    const ACCENT = ${JSON.stringify(colors.accent)};
    const WARNING = ${JSON.stringify(colors.warning || '#F43F5E')};
    const CTA_TEXT = ${JSON.stringify(ctaText)};
    const SPEED_SEC = ${speedSec};
    let stageW = ${width};
    let stageH = ${height};
    let currentTime = 0;
    let playing = true;
    let lastTs = performance.now();
    let lastSceneKey = '';

    function fitStage() {
      const stage = document.getElementById('stage');
      const scale = Math.min(window.innerWidth / stageW, window.innerHeight / stageH);
      stage.style.width = stageW + 'px';
      stage.style.height = stageH + 'px';
      stage.style.transform = 'scale(' + scale + ')';
    }
    window.addEventListener('resize', fitStage);
    fitStage();

    function easeOutCubic(x) {
      return 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
    }

    function escapeHtml(str) {
      return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function shortText(str, maxWords = 7) {
      const words = String(str || '').replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean);
      return words.slice(0, maxWords).join(' ');
    }

    function buildSceneMarkup(scene, idx) {
      const vt = scene.visualType || 'hero-hook';
      const img = scene.resolvedImage || '';
      const headline = escapeHtml(shortText(scene.onScreenText || scene.title || '', 7));
      const desc = escapeHtml(shortText(scene.visualSummary || scene.onScreenText || scene.title || '', 7));
      const badge = escapeHtml(shortText(scene.title || ('مشهد ' + (idx + 1)), 5));

      if (vt === 'before-after') {
        return \`
          <div class="badge">\${badge}</div>
          <h1 class="headline">\${headline}</h1>
          <div class="ba-grid">
            <div class="ba-box ba-before">
              <span class="ba-tag" style="background:\${WARNING}25;color:\${WARNING}">قبل</span>
              <div class="desc-text">\${escapeHtml(scene.beforeText || 'تشتت ووقت ضائع في التفاصيل اليدوية')}</div>
            </div>
            <div class="ba-box ba-after">
              <span class="ba-tag" style="background:\${ACCENT}25;color:\${ACCENT}">بعد</span>
              <div class="desc-text">\${escapeHtml(scene.afterText || desc)}</div>
            </div>
          </div>
        \`;
      }

      if (vt === 'stat-counter') {
        const rawStat = String(scene.statNumber || '100%');
        return \`
          <div class="badge">\${badge}</div>
          <h1 class="headline">\${headline}</h1>
          <div class="stat-wrap">
            <div class="stat-ring">
              <svg width="240" height="240" viewBox="0 0 240 240">
                <circle cx="120" cy="120" r="102" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="18"/>
                <circle id="statArc" cx="120" cy="120" r="102" fill="none" stroke="\${ACCENT}" stroke-width="18"
                  stroke-dasharray="641" stroke-dashoffset="641" stroke-linecap="round"/>
              </svg>
              <div class="stat-val" id="statNum" data-target="\${escapeHtml(rawStat)}">\${escapeHtml(rawStat)}</div>
            </div>
            <div style="text-align:right;flex:1">
              <div class="desc-text">\${desc}</div>
            </div>
          </div>
        \`;
      }

      if (vt === 'process-flow' || vt === 'feature-grid') {
        const parts = (scene.narration || scene.visualDirection || '')
          .split(/[،.؛\\n]+/)
          .map(s => s.trim())
          .filter(s => s.length > 4)
          .slice(0, 3);
        const items = parts.length >= 2 ? parts : [desc, scene.visualDirection || 'تنفيذ متقن ومتزامن'];
        return \`
          <div class="badge">\${badge}</div>
          <h1 class="headline">\${headline}</h1>
          <div class="steps-grid">
            \${items.map((txt, i) => \`
              <div class="step-card">
                <div class="step-num">0\${i + 1}</div>
                <div class="desc-text" style="font-size:30px">\${escapeHtml(txt)}</div>
              </div>
            \`).join('')}
          </div>
        \`;
      }

      if (vt === 'cta-outro') {
        return \`
          <div class="cta-box">
            \${img ? \`<img src="\${img}" alt="" style="width:160px;height:160px;border-radius:32px;object-fit:cover;border:2px solid \${ACCENT}" />\` : ''}
            <h1 class="headline" style="margin-bottom:0">\${headline}</h1>
            <div class="sub-text">\${desc}</div>
            <div class="cta-btn">\${escapeHtml(CTA_TEXT)}</div>
          </div>
        \`;
      }

      if (vt === 'product-showcase' || vt === 'device-mockup' || vt === 'highlight-card') {
        return \`
          <div class="badge">\${badge}</div>
          <h1 class="headline">\${headline}</h1>
          <div class="showcase-grid">
            \${img ? \`<div class="device-frame"><img src="\${img}" alt="" /></div>\` : ''}
            <div class="info-card">
              <div class="desc-text">\${desc}</div>
            </div>
          </div>
        \`;
      }

      // Default: hero-hook
      return \`
        <div class="badge">\${badge}</div>
        <h1 class="headline">\${headline}</h1>
        \${img ? \`
          <div class="hero-showcase">
            <img id="heroImg" src="\${img}" alt="" />
            <div class="hero-showcase-overlay">
              <div class="desc-text">\${desc}</div>
            </div>
          </div>
        \` : \`
          <div class="info-card" style="max-width:880px;text-align:center">
            <div class="desc-text">\${desc}</div>
          </div>
        \`}
      \`;
    }

    function renderAt(t) {
      if (!SCENES.length) return;
      let idx = SCENES.findIndex(s => t >= s.startSec && t < s.endSec);
      if (idx === -1) idx = t >= TOTAL_DURATION ? SCENES.length - 1 : 0;
      const scene = SCENES[idx];
      const sceneDur = Math.max(0.5, (scene.endSec || 5) - (scene.startSec || 0));
      const localT = Math.max(0, t - (scene.startSec || 0));

      // Continuous ambient background motion (deterministic by t)
      const gridBg = document.getElementById('gridBg');
      if (gridBg) gridBg.style.transform = 'translateY(' + ((t * 16) % 68) + 'px)';
      const orb1 = document.getElementById('orb1');
      if (orb1) orb1.style.transform = 'translate(' + (Math.sin(t * 0.7) * 50) + 'px,' + (Math.cos(t * 0.5) * 40) + 'px)';
      const orb2 = document.getElementById('orb2');
      if (orb2) orb2.style.transform = 'translate(' + (Math.cos(t * 0.6) * 45) + 'px,' + (Math.sin(t * 0.4) * 35) + 'px)';

      const sceneKey = idx + ':' + (scene.visualType || '');
      if (sceneKey !== lastSceneKey) {
        lastSceneKey = sceneKey;
        document.getElementById('sceneLayer').innerHTML = buildSceneMarkup(scene, idx);
        const bgPhoto = document.getElementById('bgPhoto');
        if (scene.resolvedImage) {
          bgPhoto.src = scene.resolvedImage;
          bgPhoto.style.display = 'block';
        } else {
          bgPhoto.style.display = 'none';
        }
      }

      document.getElementById('sceneCounter').textContent =
        String(idx + 1).padStart(2, '0') + ' / ' + String(SCENES.length).padStart(2, '0');

      // Scene entrance & exit choreography
      const enterP = easeOutCubic(localT / Math.max(0.15, SPEED_SEC));
      const exitWindow = Math.min(0.3, sceneDur * 0.15);
      const exitP = localT > (sceneDur - exitWindow)
        ? Math.max(0, 1 - (localT - (sceneDur - exitWindow)) / exitWindow)
        : 1;
      const layer = document.getElementById('sceneLayer');
      layer.style.opacity = (enterP * exitP).toFixed(3);
      layer.style.transform = 'translateY(' + ((1 - enterP) * 36).toFixed(1) + 'px) scale(' + (0.96 + 0.04 * enterP).toFixed(4) + ')';

      // Ken Burns on background photo & hero image
      const zoom = 1 + Math.min(0.12, (localT / sceneDur) * 0.12);
      const bgPhoto = document.getElementById('bgPhoto');
      if (bgPhoto && bgPhoto.style.display !== 'none') {
        bgPhoto.style.transform = 'scale(' + zoom.toFixed(4) + ')';
      }
      const heroImg = document.getElementById('heroImg');
      if (heroImg) {
        heroImg.style.transform = 'scale(' + (1 + (localT / sceneDur) * 0.08).toFixed(4) + ')';
      }

      // Stat counter animation
      const statArc = document.getElementById('statArc');
      if (statArc) {
        const arcP = easeOutCubic(localT / Math.min(1.4, sceneDur * 0.6));
        statArc.style.strokeDashoffset = String(641 * (1 - 0.82 * arcP));
        const statEl = document.getElementById('statNum');
        if (statEl) {
          const target = statEl.getAttribute('data-target') || '';
          const numMatch = target.match(/(\\d+)/);
          if (numMatch) {
            const val = Math.round(Number(numMatch[1]) * arcP);
            statEl.textContent = target.replace(numMatch[1], String(val));
          }
        }
      }

      // Short-chunk captions (<= 6-7 words per brand.md), synced to word timestamps when available
      const activeCue = CUES.find(c => t >= c.start && t <= c.end)
        || CUES.find(c => t < c.start && c.start >= (scene.startSec || 0) && c.end <= (scene.endSec || TOTAL_DURATION))
        || null;
      const capEl = document.getElementById('captions');
      if (activeCue && activeCue.text) {
        const cueWords = activeCue.text.split(/\\s+/).filter(Boolean);
        let activeWordIdx = 0;
        if (Array.isArray(activeCue.words) && activeCue.words.length === cueWords.length) {
          const foundIdx = activeCue.words.findIndex(w => t >= w.start && t <= w.end);
          if (foundIdx !== -1) {
            activeWordIdx = foundIdx;
          } else {
            const passed = activeCue.words.filter(w => t >= w.start).length;
            activeWordIdx = Math.min(cueWords.length - 1, Math.max(0, passed - 1));
          }
        } else {
          const cueDur = Math.max(0.2, activeCue.end - activeCue.start);
          const cueP = Math.min(1, Math.max(0, (t - activeCue.start) / cueDur));
          activeWordIdx = Math.min(cueWords.length - 1, Math.floor(cueP * cueWords.length));
        }
        capEl.innerHTML = cueWords.map((w, i) =>
          '<span class="word ' + (i === activeWordIdx ? 'active' : '') + '">' + escapeHtml(w) + '</span>'
        ).join('');
      } else {
        capEl.innerHTML = '';
      }

      document.getElementById('progressFill').style.width = Math.min(100, (t / TOTAL_DURATION) * 100) + '%';
    }

    window.__setStageSize = function(w, h) {
      stageW = Number(w) || stageW;
      stageH = Number(h) || stageH;
      fitStage();
    };

    window.__renderFrameAt = function(t) {
      playing = false;
      currentTime = Number(t) || 0;
      renderAt(currentTime);
    };

    function tick(now) {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      if (playing) {
        currentTime += dt;
        if (currentTime > TOTAL_DURATION) currentTime = 0;
        renderAt(currentTime);
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'TIMEUPDATE', time: currentTime }, '*');
        }
      }
      requestAnimationFrame(tick);
    }

    window.addEventListener('message', (e) => {
      if (e.data?.type === 'SEEK') {
        currentTime = Number(e.data.time) || 0;
        renderAt(currentTime);
      } else if (e.data?.type === 'TOGGLE') {
        playing = Boolean(e.data.playing);
      }
    });

    renderAt(0);
    requestAnimationFrame(tick);
  </script>
</body>
</html>`;
}
