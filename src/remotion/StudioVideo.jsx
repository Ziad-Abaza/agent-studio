import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

function shortText(str, maxWords = 8) {
  const lines = String(str || '')
    .replace(/<[^>]+>/g, ' ')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  let remaining = maxWords;
  const out = [];
  for (const line of lines) {
    if (remaining <= 0) break;
    const words = line.split(/\s+/).filter(Boolean).slice(0, remaining);
    remaining -= words.length;
    if (words.length > 0) out.push(words.join(' '));
  }
  return out.join('\n');
}

/**
 * Isolates phone numbers (dir="ltr" + nowrap) and Latin/English segments (<bdi>)
 * inside Arabic RTL headlines/CTAs, while preserving explicit line breaks.
 */
function renderBidiText(text) {
  const lines = String(text || '').split('\n');
  const tokenRegex = /(\+?\d[\d\s\-]{5,}\d|[A-Za-z0-9][A-Za-z0-9.+_-]*(?:\s+[A-Za-z0-9.+_-]+)*)/g;

  return lines.map((line, li) => {
    const parts = [];
    let lastIdx = 0;
    let match;
    while ((match = tokenRegex.exec(line)) !== null) {
      if (match.index > lastIdx) {
        parts.push(line.slice(lastIdx, match.index));
      }
      const token = match[0];
      const isPhone = /^\+?\d[\d\s\-]{5,}\d$/.test(token.trim());
      if (isPhone) {
        parts.push(
          <span
            key={`${li}-${match.index}`}
            dir="ltr"
            style={{
              display: 'inline-block',
              whiteSpace: 'nowrap',
              unicodeBidi: 'isolate',
            }}
          >
            {token}
          </span>
        );
      } else {
        parts.push(
          <bdi key={`${li}-${match.index}`} dir="ltr" style={{ unicodeBidi: 'isolate' }}>
            {token}
          </bdi>
        );
      }
      lastIdx = match.index + token.length;
    }
    if (lastIdx < line.length) {
      parts.push(line.slice(lastIdx));
    }
    return (
      <React.Fragment key={li}>
        {parts}
        {li < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

/**
 * Renders video (screen recording / live footage) or image with optional crop,
 * smooth animated zoom/pan toward a focus point, and click highlight ripple.
 */
function SceneMedia({ scene, accent, localFrame = 0, durFrames = 90, style = {} }) {
  const progress = Math.min(1, Math.max(0, localFrame / Math.max(1, durFrames - 1)));
  const zoomCfg = scene.zoom || {};
  const fromScale = Number(zoomCfg.fromScale || 1);
  const toScale = Number(zoomCfg.toScale || (scene.videoUrl ? 1.12 : 1.06));
  const scale = interpolate(progress, [0, 1], [fromScale, toScale], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(0.33, 0.0, 0.67, 1),
  });
  const focusX = interpolate(
    progress,
    [0, 1],
    [Number(zoomCfg.fromFocusX ?? zoomCfg.focusX ?? 50), Number(zoomCfg.toFocusX ?? zoomCfg.focusX ?? 50)],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const focusY = interpolate(
    progress,
    [0, 1],
    [Number(zoomCfg.fromFocusY ?? zoomCfg.focusY ?? 50), Number(zoomCfg.toFocusY ?? zoomCfg.focusY ?? 50)],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const crop = scene.crop || {};
  const isScreenshot = scene.assetType === 'screenshot';
  const isPortrait = scene.assetType === 'portrait' || scene.assetType === 'photo';
  const objFit = crop.fit || (isScreenshot ? 'contain' : 'cover');
  const objPos = crop.position || (isPortrait ? '50% 18%' : `${focusX}% ${focusY}%`);

  const clickPt = scene.clickPoint || null;
  const clickStart = clickPt ? Math.round((clickPt.startPct ?? 0.35) * durFrames) : -1;
  const clickAge = clickPt && localFrame >= clickStart ? localFrame - clickStart : -1;
  const rippleScale =
    clickAge >= 0
      ? interpolate(clickAge % 24, [0, 23], [0.4, 2.2], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;
  const rippleOpacity =
    clickAge >= 0
      ? interpolate(clickAge % 24, [0, 23], [0.95, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;

  const mediaStyle = {
    width: '100%',
    height: '100%',
    objectFit: objFit,
    objectPosition: objPos,
    scale: String(scale),
    transformOrigin: `${focusX}% ${focusY}%`,
    ...style,
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      {scene.videoUrl ? (
        <OffthreadVideo
          src={scene.videoUrl}
          muted
          startFrom={Number(scene.trimStartFrame || 0)}
          style={mediaStyle}
        />
      ) : scene.imageUrl ? (
        <Img src={scene.imageUrl} style={mediaStyle} />
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            background: `radial-gradient(circle at 30% 30%, ${accent}33, transparent 70%)`,
          }}
        />
      )}

      {/* Click position highlight (cursor + pulsing ring) */}
      {clickPt && clickAge >= 0 && (
        <div
          style={{
            position: 'absolute',
            left: `${clickPt.x ?? 50}%`,
            top: `${clickPt.y ?? 50}%`,
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
            zIndex: 20,
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              border: `4px solid ${accent}`,
              background: `${accent}22`,
              transform: `scale(${rippleScale})`,
              opacity: rippleOpacity,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: accent,
              border: '3px solid #FFFFFF',
              boxShadow: `0 0 18px ${accent}`,
              transform: 'translate(-50%, -50%)',
            }}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Template 1: خطاف (Hero Hook)
 */
function HeroHookTemplate({ scene, colors, isYoutube, enter, localFrame, durFrames }) {
  const headline = shortText(scene.text || scene.onScreenText || scene.title, 8);
  const hasMedia = Boolean(scene.videoUrl || scene.imageUrl);
  const isPortrait = scene.assetType === 'portrait' || scene.assetType === 'photo';
  const mediaWidth = isYoutube ? 980 : isPortrait ? 820 : 940;
  const mediaHeight = isYoutube ? 460 : isPortrait ? 860 : 680;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 32, width: '100%' }}>
      <h1
        style={{
          fontSize: isYoutube ? 78 : 88,
          fontWeight: 900,
          lineHeight: 1.24,
          textAlign: 'center',
          color: colors.textPrimary,
          textShadow: '0 12px 36px rgba(0,0,0,0.55)',
          translate: `0px ${(1 - enter) * 32}px`,
          opacity: enter,
          margin: 0,
        }}
      >
        {renderBidiText(headline)}
      </h1>
      {hasMedia && (
        <div
          style={{
            width: mediaWidth,
            height: mediaHeight,
            borderRadius: 36,
            overflow: 'hidden',
            border: `2px solid ${colors.accent}66`,
            boxShadow: '0 30px 90px rgba(0,0,0,0.55)',
            scale: String(0.94 + 0.06 * enter),
            opacity: enter,
          }}
        >
          <SceneMedia scene={scene} accent={colors.accent} localFrame={localFrame} durFrames={durFrames} />
        </div>
      )}
    </div>
  );
}

/**
 * Template 2: شرح شاشة (Screen Guide with full screenshot fit, smooth zoom & designed text fallback)
 */
function ScreenGuideTemplate({ scene, colors, isYoutube, enter, localFrame, durFrames }) {
  const headline = shortText(scene.text || scene.onScreenText || scene.title, 8);
  const hasMedia = Boolean(scene.videoUrl || scene.imageUrl);
  const isScreenshot = scene.assetType === 'screenshot';
  const isPortrait = scene.assetType === 'portrait' || scene.assetType === 'photo';
  const stepLabel = shortText(scene.stepLabel || '', 5);

  // Designed text/feature card when no screenshot/media is available
  if (!hasMedia) {
    const subLines = String(scene.narration || scene.visualDirection || '')
      .split(/[،.؛\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 4)
      .slice(0, 3);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 36, width: '100%' }}>
        <h1
          style={{
            fontSize: isYoutube ? 72 : 82,
            fontWeight: 900,
            lineHeight: 1.25,
            textAlign: 'center',
            color: colors.textPrimary,
            margin: 0,
            opacity: enter,
          }}
        >
          {renderBidiText(headline)}
        </h1>
        <div
          style={{
            width: isYoutube ? 1160 : 940,
            padding: isYoutube ? '44px 52px' : '48px 44px',
            borderRadius: 36,
            background: `linear-gradient(155deg, ${colors.accent}18, rgba(15,23,42,0.85))`,
            border: `2px solid ${colors.accent}77`,
            boxShadow: '0 28px 80px rgba(0,0,0,0.55)',
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
            opacity: enter,
            translate: `0px ${(1 - enter) * 24}px`,
          }}
        >
          {(subLines.length > 0 ? subLines : [scene.onScreenText || scene.title]).map((pt, idx) => {
            const activeBullet = (scene.subShotIndex ?? 0) % Math.max(1, subLines.length);
            const isHighlighted = idx === activeBullet;
            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20,
                  padding: '22px 28px',
                  borderRadius: 24,
                  background: isHighlighted ? `${colors.accent}22` : 'rgba(255,255,255,0.05)',
                  border: isHighlighted ? `1.5px solid ${colors.accent}` : '1px solid rgba(255,255,255,0.1)',
                  fontSize: isYoutube ? 34 : 40,
                  fontWeight: 800,
                  color: colors.textPrimary,
                  lineHeight: 1.35,
                }}
              >
                <span
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    background: isHighlighted ? colors.accent : 'rgba(255,255,255,0.35)',
                    boxShadow: isHighlighted ? `0 0 16px ${colors.accent}` : 'none',
                    flexShrink: 0,
                  }}
                />
                <span>{renderBidiText(pt)}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, width: '100%' }}>
      <h1
        style={{
          fontSize: isYoutube ? 68 : 78,
          fontWeight: 900,
          lineHeight: 1.24,
          textAlign: 'center',
          color: colors.textPrimary,
          margin: 0,
          opacity: enter,
        }}
      >
        {renderBidiText(headline)}
      </h1>
      <div
        style={{
          width: isYoutube ? 1200 : isPortrait ? 820 : 960,
          height: isYoutube ? 560 : isPortrait ? 820 : 760,
          borderRadius: 32,
          overflow: 'hidden',
          border: `2px solid ${colors.accent}77`,
          background: '#080C16',
          boxShadow: '0 28px 80px rgba(0,0,0,0.6)',
          display: 'flex',
          flexDirection: 'column',
          opacity: enter,
          translate: `0px ${(1 - enter) * 24}px`,
        }}
      >
        {isScreenshot && (
          <div
            style={{
              height: 40,
              background: 'rgba(255,255,255,0.06)',
              borderBottom: '1px solid rgba(255,255,255,0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 18px',
              direction: 'ltr',
            }}
          >
            <div style={{ display: 'flex', gap: 8 }}>
              <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#EF4444' }} />
              <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#F59E0B' }} />
              <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#10B981' }} />
            </div>
            {stepLabel && (
              <span style={{ fontSize: 18, fontWeight: 700, color: colors.textSecondary, direction: 'rtl' }}>
                {stepLabel}
              </span>
            )}
          </div>
        )}
        <div style={{ flex: 1, overflow: 'hidden' }}>
          <SceneMedia scene={scene} accent={colors.accent} localFrame={localFrame} durFrames={durFrames} />
        </div>
      </div>
    </div>
  );
}

/**
 * Template 3: مقارنة (Comparison Before/After)
 */
function ComparisonTemplate({ scene, colors, isYoutube, enter }) {
  const headline = shortText(scene.text || scene.onScreenText || scene.title, 5);
  const beforeTxt = shortText(scene.beforeText || 'الوضع قبل التطبيق', 5);
  const afterTxt = shortText(scene.afterText || 'النتيجة بعد التطبيق', 5);
  const warning = colors.warning || '#F43F5E';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 32, width: '100%' }}>
      <h1 style={{ fontSize: isYoutube ? 68 : 76, fontWeight: 900, textAlign: 'center', margin: 0, opacity: enter }}>
        {headline}
      </h1>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isYoutube ? '1fr 1fr' : '1fr',
          gap: 24,
          width: isYoutube ? 1320 : 900,
          opacity: enter,
          scale: String(0.95 + 0.05 * enter),
        }}
      >
        <div
          style={{
            padding: 36,
            borderRadius: 28,
            background: `${warning}1A`,
            border: `2px solid ${warning}77`,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <span
            style={{
              alignSelf: 'flex-start',
              padding: '6px 18px',
              borderRadius: 999,
              background: `${warning}33`,
              color: warning,
              fontSize: 24,
              fontWeight: 800,
            }}
          >
            قبل
          </span>
          <div style={{ fontSize: isYoutube ? 32 : 38, fontWeight: 800, color: colors.textPrimary }}>{beforeTxt}</div>
        </div>
        <div
          style={{
            padding: 36,
            borderRadius: 28,
            background: `${colors.accent}1A`,
            border: `2px solid ${colors.accent}88`,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <span
            style={{
              alignSelf: 'flex-start',
              padding: '6px 18px',
              borderRadius: 999,
              background: `${colors.accent}33`,
              color: colors.accent,
              fontSize: 24,
              fontWeight: 800,
            }}
          >
            بعد
          </span>
          <div style={{ fontSize: isYoutube ? 32 : 38, fontWeight: 800, color: colors.textPrimary }}>{afterTxt}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Template 4: رقم (Stat Number with separate prefix, animated value, and suffix)
 */
function StatNumberTemplate({ scene, colors, fonts, isYoutube, enter, localFrame, fps }) {
  const rawStat = String(scene.statNumber ?? '3X').trim();
  const numMatch = rawStat.match(/^([+<>~]?)(\d+(?:\.\d+)?)(.*)$/);
  const prefix = scene.statPrefix !== undefined ? scene.statPrefix : (numMatch?.[1] || '');
  const targetVal = scene.statValue != null ? Number(scene.statValue) : Number(numMatch?.[2] || 0);
  const suffix = scene.statSuffix !== undefined ? scene.statSuffix : (numMatch?.[3] || '');

  const rawHeadline = shortText(scene.text || scene.onScreenText || scene.title, 8);
  const headline = targetVal
    ? rawHeadline
        .replace(new RegExp(`[+<>~]?\\s*${targetVal}\\s*`, 'g'), ' ')
        .replace(/\s+/g, ' ')
        .trim()
    : rawHeadline;

  const progress = scene.isContinuation || (scene.subShotIndex ?? 0) > 0
    ? 1
    : Math.min(1, localFrame / Math.max(1, fps * 0.9));
  const animatedVal = Math.round(targetVal * progress);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 40, width: '100%' }}>
      <h1 style={{ fontSize: isYoutube ? 72 : 82, fontWeight: 900, textAlign: 'center', margin: 0, opacity: enter }}>
        {renderBidiText(headline)}
      </h1>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '56px 84px',
          borderRadius: 40,
          background: 'rgba(255,255,255,0.06)',
          border: `2px solid ${colors.accent}66`,
          boxShadow: `0 24px 70px ${colors.accent}22`,
          opacity: enter,
        }}
      >
        <div
          dir="ltr"
          style={{
            fontFamily: fonts?.latin || 'JetBrains Mono',
            fontSize: isYoutube ? 136 : 164,
            fontWeight: 900,
            color: colors.accent,
            textShadow: `0 0 40px ${colors.accent}66`,
            whiteSpace: 'nowrap',
            unicodeBidi: 'isolate',
          }}
        >
          {prefix}
          {animatedVal}
          {suffix}
        </div>
      </div>
    </div>
  );
}

/**
 * Template 5: خاتمة (CTA Outro)
 */
function CtaOutroTemplate({ scene, colors, ctaText, isYoutube, enter }) {
  const headline = shortText(scene.text || scene.onScreenText || scene.title, 8);
  const hasPortrait = Boolean(scene.imageUrl) && (scene.assetType === 'portrait' || scene.assetType === 'photo');
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 32,
        padding: isYoutube ? '56px 64px' : '64px 48px',
        borderRadius: 40,
        background: `linear-gradient(155deg, ${colors.accent}22, rgba(255,255,255,0.04))`,
        border: `2px solid ${colors.accent}`,
        boxShadow: `0 30px 90px ${colors.accent}33`,
        maxWidth: isYoutube ? 1080 : 940,
        width: '100%',
        textAlign: 'center',
        opacity: enter,
        scale: String(0.92 + 0.08 * enter),
      }}
    >
      {hasPortrait && (
        <div
          style={{
            width: isYoutube ? 160 : 210,
            height: isYoutube ? 160 : 210,
            borderRadius: '50%',
            overflow: 'hidden',
            border: `3px solid ${colors.accent}`,
            boxShadow: `0 12px 36px ${colors.accent}44`,
          }}
        >
          <Img
            src={scene.imageUrl}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: scene.crop?.position || '50% 18%',
            }}
          />
        </div>
      )}
      <h1 style={{ fontSize: isYoutube ? 72 : 82, fontWeight: 900, margin: 0, color: colors.textPrimary, lineHeight: 1.25 }}>
        {renderBidiText(headline)}
      </h1>
      <div
        style={{
          padding: '22px 44px',
          borderRadius: 999,
          background: colors.accent,
          color: colors.primary,
          fontSize: isYoutube ? 34 : 38,
          fontWeight: 900,
          lineHeight: 1.35,
        }}
      >
        {renderBidiText(ctaText)}
      </div>
    </div>
  );
}

function SceneRenderer({ scene, colors, fonts, ctaText, isYoutube, durFrames, nextIsContinuation }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rawEnter = spring({ frame, fps, config: { damping: 18, stiffness: 160 } });
  const enter = scene.isContinuation ? 1 : rawEnter;

  const fadeIn = scene.isContinuation
    ? 1
    : interpolate(frame, [0, 7], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = nextIsContinuation
    ? 1
    : interpolate(frame, [Math.max(1, durFrames - 7), Math.max(2, durFrames)], [1, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
  const sceneOpacity = Math.min(fadeIn, fadeOut);

  const tpl = scene.template || scene.visualType || 'hero-hook';

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        padding: isYoutube ? '100px 80px 150px' : '115px 52px 310px',
        opacity: sceneOpacity,
      }}
    >
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 24,
        }}
      >
        {tpl === 'comparison' || tpl === 'before-after' ? (
          <ComparisonTemplate scene={scene} colors={colors} isYoutube={isYoutube} enter={enter} />
        ) : tpl === 'stat-number' || tpl === 'stat-counter' ? (
          <StatNumberTemplate
            scene={scene}
            colors={colors}
            fonts={fonts}
            isYoutube={isYoutube}
            enter={enter}
            localFrame={frame}
            fps={fps}
          />
        ) : tpl === 'cta-outro' ? (
          <CtaOutroTemplate scene={scene} colors={colors} ctaText={ctaText} isYoutube={isYoutube} enter={enter} />
        ) : tpl === 'screen-guide' || tpl === 'product-showcase' || tpl === 'device-mockup' || tpl === 'process-flow' || tpl === 'feature-grid' ? (
          <ScreenGuideTemplate
            scene={scene}
            colors={colors}
            isYoutube={isYoutube}
            enter={enter}
            localFrame={frame}
            durFrames={durFrames}
          />
        ) : (
          <HeroHookTemplate
            scene={scene}
            colors={colors}
            isYoutube={isYoutube}
            enter={enter}
            localFrame={frame}
            durFrames={durFrames}
          />
        )}
      </div>
    </AbsoluteFill>
  );
}

function AnimatedGridOverlay() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        backgroundImage:
          'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
        backgroundSize: '68px 68px',
        translate: `0px ${(frame * 0.6) % 68}px`,
        pointerEvents: 'none',
      }}
    />
  );
}

function SceneCounter({ scenes }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;
  const activeSceneIdx = Math.max(
    0,
    scenes.findIndex((s) => currentSec >= s.startSec && currentSec < s.endSec)
  );
  return (
    <span dir="ltr" style={{ display: 'inline-block', unicodeBidi: 'isolate', whiteSpace: 'nowrap' }}>
      {String(activeSceneIdx + 1).padStart(2, '0')} / {String(Math.max(1, scenes.length)).padStart(2, '0')}
    </span>
  );
}

function CaptionOverlay({ subtitleCues, colors, isYoutube, subtitleFontSize, subtitlePosition }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;
  const currentMs = currentSec * 1000;

  const activeCue =
    subtitleCues.find((c) => {
      const start = c.startMs != null ? c.startMs : (c.start ?? 0) * 1000;
      const end = c.endMs != null ? c.endMs : (c.end ?? 0) * 1000;
      return currentMs >= start && currentMs <= end;
    }) || null;

  if (!activeCue || !activeCue.text) return null;

  const cueStartSec = activeCue.startMs != null ? activeCue.startMs / 1000 : Number(activeCue.start ?? 0);
  const cueEndSec = activeCue.endMs != null ? activeCue.endMs / 1000 : Number(activeCue.end ?? cueStartSec + 0.5);
  const cueWords = activeCue.text.split(/\s+/).filter(Boolean);

  let activeWordIdx = 0;
  if (Array.isArray(activeCue.words) && activeCue.words.length === cueWords.length) {
    const found = activeCue.words.findIndex((w) => currentSec >= w.start && currentSec <= w.end);
    if (found !== -1) activeWordIdx = found;
    else {
      const passed = activeCue.words.filter((w) => currentSec >= w.start).length;
      activeWordIdx = Math.min(cueWords.length - 1, Math.max(0, passed - 1));
    }
  } else {
    const cueDur = Math.max(0.2, cueEndSec - cueStartSec);
    const p = Math.min(1, Math.max(0, (currentSec - cueStartSec) / cueDur));
    activeWordIdx = Math.min(cueWords.length - 1, Math.floor(p * cueWords.length));
  }

  const resolvedFontSize = Number(subtitleFontSize) || (isYoutube ? 44 : 52);
  const posStyle =
    subtitlePosition === 'top'
      ? { top: isYoutube ? 110 : 180 }
      : subtitlePosition === 'middle'
        ? { top: '46%', transform: 'translateY(-50%)' }
        : { bottom: isYoutube ? 72 : 280 };

  return (
    <div
      dir="rtl"
      style={{
        position: 'absolute',
        ...posStyle,
        left: isYoutube ? 120 : 72,
        right: isYoutube ? 120 : 72,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: '8px 12px',
        zIndex: 40,
        unicodeBidi: 'plaintext',
      }}
    >
      {cueWords.map((word, wi) => {
        const isActive = wi === activeWordIdx;
        return (
          <span
            key={wi}
            style={{
              fontSize: resolvedFontSize,
              fontWeight: 900,
              padding: '4px 12px',
              borderRadius: 14,
              color: isActive ? '#0F172A' : '#FFFFFF',
              background: isActive ? colors.accent : 'rgba(15,23,42,0.45)',
              textShadow: isActive
                ? 'none'
                : '0 4px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000',
              scale: isActive ? '1.08' : '1',
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
}

function ProgressBar({ accent }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progressPct = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <div
      style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 10,
        background: 'rgba(255,255,255,0.1)',
        zIndex: 50,
      }}
    >
      <div style={{ height: '100%', width: `${progressPct}%`, background: accent }} />
    </div>
  );
}

export const StudioVideo = ({
  channelName,
  ctaText,
  logoUrl,
  audioUrl,
  colors,
  fonts,
  motionSettings,
  renderSettings,
  scenes,
  subtitleCues,
}) => {
  const { fps, width, height } = useVideoConfig();
  const isYoutube = width > height;

  const isMinimal = motionSettings?.theme === 'minimal';
  const isBold = motionSettings?.theme === 'bold';
  const showLogo = renderSettings?.showLogo !== false;
  const burnSubtitles = renderSettings?.burnSubtitles !== false;
  const subtitleFontSize = renderSettings?.subtitleFontSize;
  const subtitlePosition = renderSettings?.subtitlePosition || 'bottom';
  const showProgressBar = motionSettings?.showProgressBar !== false;
  const showSceneBadge = motionSettings?.showSceneBadge !== false;

  return (
    <AbsoluteFill
      dir="rtl"
      style={{
        background: isMinimal
          ? colors.primary
          : isBold
            ? `linear-gradient(135deg, ${colors.primary} 0%, ${colors.secondary} 60%, ${colors.accent}22 100%)`
            : `radial-gradient(circle at 25% 18%, ${colors.secondary} 0%, ${colors.primary} 74%)`,
        color: colors.textPrimary,
        fontFamily: `'${fonts?.arabic || 'Cairo'}', 'Cairo', sans-serif`,
        overflow: 'hidden',
      }}
    >
      {!isMinimal && <AnimatedGridOverlay />}

      {/* Brand Bar */}
      <div
        style={{
          position: 'absolute',
          top: isYoutube ? 40 : 60,
          left: isYoutube ? 64 : 56,
          right: isYoutube ? 64 : 56,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 30,
        }}
      >
        {showLogo ? (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 24px',
              borderRadius: 999,
              background: 'rgba(15,23,42,0.65)',
              border: '1.5px solid rgba(255,255,255,0.14)',
              fontSize: isYoutube ? 24 : 28,
              fontWeight: 800,
            }}
          >
            {logoUrl ? (
              <Img src={logoUrl} style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'contain' }} />
            ) : (
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  background: colors.accent,
                  boxShadow: `0 0 16px ${colors.accent}`,
                }}
              />
            )}
            <span>{channelName}</span>
          </div>
        ) : (
          <div />
        )}
        <div
          style={{
            fontFamily: fonts?.latin || 'JetBrains Mono',
            fontSize: 24,
            color: colors.textSecondary,
          }}
        >
          <SceneCounter scenes={scenes} />
        </div>
      </div>

      {/* Sequences per scene */}
      {scenes.map((scene, idx) => {
        const from = Math.max(0, Math.round((scene.startSec || 0) * fps));
        const end = Math.max(from + 1, Math.round((scene.endSec || (scene.startSec || 0) + 4) * fps));
        const durFrames = Math.max(1, end - from);
        return (
          <Sequence key={scene.id ?? idx} from={from} durationInFrames={durFrames}>
            <SceneRenderer
              scene={scene}
              idx={idx}
              colors={colors}
              fonts={fonts}
              ctaText={ctaText}
              showSceneBadge={showSceneBadge}
              isYoutube={isYoutube}
              durFrames={durFrames}
              nextIsContinuation={Boolean(scenes[idx + 1]?.isContinuation)}
            />
          </Sequence>
        );
      })}

      {/* Word-highlighted short captions (2..4 words, inside safe zone) */}
      {burnSubtitles && (
        <CaptionOverlay
          subtitleCues={subtitleCues}
          colors={colors}
          isYoutube={isYoutube}
          subtitleFontSize={subtitleFontSize}
          subtitlePosition={subtitlePosition}
        />
      )}

      {/* Progress Bar */}
      {showProgressBar && <ProgressBar accent={colors.accent} />}

      {/* Audio Track */}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
};
