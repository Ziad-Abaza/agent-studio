import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

function shortText(str, maxWords = 5) {
  const words = String(str || '')
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.slice(0, maxWords).join(' ');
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
  const scale = interpolate(progress, [0, 1], [fromScale, toScale], { extrapolateRight: 'clamp' });
  const focusX = Number(zoomCfg.focusX ?? 50);
  const focusY = Number(zoomCfg.focusY ?? 50);

  const crop = scene.crop || {};
  const objPos = crop.position || `${focusX}% ${focusY}%`;

  const clickPt = scene.clickPoint || null;
  const clickStart = clickPt ? Math.round((clickPt.startPct ?? 0.35) * durFrames) : -1;
  const clickAge = clickPt && localFrame >= clickStart ? localFrame - clickStart : -1;
  const rippleScale = clickAge >= 0 ? interpolate(clickAge % 24, [0, 23], [0.4, 2.2]) : 0;
  const rippleOpacity = clickAge >= 0 ? interpolate(clickAge % 24, [0, 23], [0.95, 0]) : 0;

  const mediaStyle = {
    width: '100%',
    height: '100%',
    objectFit: crop.fit || 'cover',
    objectPosition: objPos,
    transform: `scale(${scale})`,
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
  const headline = shortText(scene.text || scene.onScreenText || scene.title, 5);
  const hasMedia = Boolean(scene.videoUrl || scene.imageUrl);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, width: '100%' }}>
      <h1
        style={{
          fontSize: isYoutube ? 78 : 88,
          fontWeight: 900,
          lineHeight: 1.2,
          textAlign: 'center',
          color: colors.textPrimary,
          textShadow: '0 12px 36px rgba(0,0,0,0.55)',
          transform: `translateY(${(1 - enter) * 32}px)`,
          opacity: enter,
          margin: 0,
        }}
      >
        {headline}
      </h1>
      {hasMedia && (
        <div
          style={{
            width: isYoutube ? 980 : 920,
            height: isYoutube ? 440 : 580,
            borderRadius: 32,
            overflow: 'hidden',
            border: `2px solid ${colors.accent}66`,
            boxShadow: '0 30px 90px rgba(0,0,0,0.55)',
            transform: `scale(${0.94 + 0.06 * enter})`,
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
 * Template 2: شرح شاشة (Screen Guide with crop, zoom & click highlight)
 */
function ScreenGuideTemplate({ scene, colors, isYoutube, enter, localFrame, durFrames }) {
  const headline = shortText(scene.text || scene.onScreenText || scene.title, 5);
  const stepLabel = shortText(scene.stepLabel || scene.motion || '', 5);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, width: '100%' }}>
      <h1
        style={{
          fontSize: isYoutube ? 64 : 74,
          fontWeight: 900,
          lineHeight: 1.2,
          textAlign: 'center',
          color: colors.textPrimary,
          margin: 0,
          opacity: enter,
        }}
      >
        {headline}
      </h1>
      <div
        style={{
          width: isYoutube ? 1160 : 930,
          height: isYoutube ? 520 : 620,
          borderRadius: 28,
          overflow: 'hidden',
          border: `2px solid ${colors.accent}77`,
          background: '#080C16',
          boxShadow: '0 28px 80px rgba(0,0,0,0.6)',
          display: 'flex',
          flexDirection: 'column',
          opacity: enter,
          transform: `translateY(${(1 - enter) * 24}px)`,
        }}
      >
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
          transform: `scale(${0.95 + 0.05 * enter})`,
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
 * Template 4: رقم (Stat Number)
 */
function StatNumberTemplate({ scene, colors, fonts, isYoutube, enter, localFrame, fps }) {
  const headline = shortText(scene.text || scene.onScreenText || scene.title, 5);
  const rawStat = String(scene.statNumber || '3X');
  const progress = Math.min(1, localFrame / Math.max(1, fps * 0.9));
  const numMatch = rawStat.match(/(\d+)/);
  const displayStat = numMatch
    ? rawStat.replace(numMatch[1], String(Math.round(Number(numMatch[1]) * progress)))
    : rawStat;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 32, width: '100%' }}>
      <h1 style={{ fontSize: isYoutube ? 68 : 76, fontWeight: 900, textAlign: 'center', margin: 0, opacity: enter }}>
        {headline}
      </h1>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '44px 64px',
          borderRadius: 36,
          background: 'rgba(255,255,255,0.06)',
          border: `2px solid ${colors.accent}66`,
          boxShadow: `0 24px 70px ${colors.accent}22`,
          opacity: enter,
        }}
      >
        <div
          style={{
            fontFamily: fonts?.latin || 'JetBrains Mono',
            fontSize: isYoutube ? 116 : 128,
            fontWeight: 900,
            color: colors.accent,
            textShadow: `0 0 40px ${colors.accent}66`,
            direction: 'ltr',
          }}
        >
          {displayStat}
        </div>
      </div>
    </div>
  );
}

/**
 * Template 5: خاتمة (CTA Outro)
 */
function CtaOutroTemplate({ scene, colors, ctaText, isYoutube, enter }) {
  const headline = shortText(scene.text || scene.onScreenText || scene.title, 5);
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 28,
        padding: '56px 64px',
        borderRadius: 40,
        background: `linear-gradient(155deg, ${colors.accent}22, rgba(255,255,255,0.04))`,
        border: `2px solid ${colors.accent}`,
        boxShadow: `0 30px 90px ${colors.accent}33`,
        maxWidth: isYoutube ? 1040 : 900,
        textAlign: 'center',
        opacity: enter,
        transform: `scale(${0.92 + 0.08 * enter})`,
      }}
    >
      <h1 style={{ fontSize: isYoutube ? 68 : 76, fontWeight: 900, margin: 0, color: colors.textPrimary }}>
        {headline}
      </h1>
      <div
        style={{
          padding: '18px 44px',
          borderRadius: 999,
          background: colors.accent,
          color: colors.primary,
          fontSize: isYoutube ? 34 : 38,
          fontWeight: 900,
        }}
      >
        {ctaText}
      </div>
    </div>
  );
}

function SceneRenderer({ scene, idx, colors, fonts, ctaText, showSceneBadge, isYoutube, durFrames }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 140 } });

  const tpl = scene.template || scene.visualType || 'hero-hook';
  const badge = shortText(scene.title || `مشهد ${idx + 1}`, 4);

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        padding: isYoutube ? '110px 90px 160px' : '150px 56px 340px',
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
        {showSceneBadge && tpl !== 'cta-outro' && (
          <div
            style={{
              padding: '8px 26px',
              borderRadius: 999,
              background: `${colors.accent}22`,
              border: `2px solid ${colors.accent}`,
              color: colors.accent,
              fontSize: isYoutube ? 24 : 28,
              fontWeight: 800,
              opacity: enter,
            }}
          >
            {badge}
          </div>
        )}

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
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isYoutube = width > height;
  const currentSec = frame / fps;

  const isMinimal = motionSettings?.theme === 'minimal';
  const showLogo = renderSettings?.showLogo !== false;
  const burnSubtitles = renderSettings?.burnSubtitles !== false;
  const showProgressBar = motionSettings?.showProgressBar !== false;
  const showSceneBadge = motionSettings?.showSceneBadge !== false;

  const activeSceneIdx = Math.max(
    0,
    scenes.findIndex((s) => currentSec >= s.startSec && currentSec < s.endSec)
  );
  const activeCue =
    subtitleCues.find((c) => currentSec >= c.start && currentSec <= c.end) || null;

  const progressPct = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 100], {
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      dir="rtl"
      style={{
        background: isMinimal
          ? colors.primary
          : `radial-gradient(circle at 25% 18%, ${colors.secondary} 0%, ${colors.primary} 74%)`,
        color: colors.textPrimary,
        fontFamily: `'${fonts?.arabic || 'Cairo'}', 'Cairo', sans-serif`,
        overflow: 'hidden',
      }}
    >
      {!isMinimal && (
        <AbsoluteFill
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
            backgroundSize: '68px 68px',
            transform: `translateY(${(frame * 0.6) % 68}px)`,
            pointerEvents: 'none',
          }}
        />
      )}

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
          {String(activeSceneIdx + 1).padStart(2, '0')} / {String(Math.max(1, scenes.length)).padStart(2, '0')}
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
            />
          </Sequence>
        );
      })}

      {/* Word-highlighted short captions (2..4 words, inside safe zone) */}
      {burnSubtitles && activeCue && activeCue.text && (
        <div
          style={{
            position: 'absolute',
            bottom: isYoutube ? 72 : 280,
            left: isYoutube ? 120 : 72,
            right: isYoutube ? 120 : 72,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '8px 12px',
            zIndex: 40,
          }}
        >
          {(() => {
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
              const cueDur = Math.max(0.2, activeCue.end - activeCue.start);
              const p = Math.min(1, Math.max(0, (currentSec - activeCue.start) / cueDur));
              activeWordIdx = Math.min(cueWords.length - 1, Math.floor(p * cueWords.length));
            }
            return cueWords.map((word, wi) => {
              const isActive = wi === activeWordIdx;
              return (
                <span
                  key={wi}
                  style={{
                    fontSize: isYoutube ? 44 : 52,
                    fontWeight: 900,
                    padding: '4px 12px',
                    borderRadius: 14,
                    color: isActive ? '#0F172A' : '#FFFFFF',
                    background: isActive ? colors.accent : 'transparent',
                    textShadow: isActive
                      ? 'none'
                      : '0 4px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000',
                    transform: isActive ? 'scale(1.08)' : 'scale(1)',
                  }}
                >
                  {word}
                </span>
              );
            });
          })()}
        </div>
      )}

      {/* Progress Bar */}
      {showProgressBar && (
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
          <div style={{ height: '100%', width: `${progressPct}%`, background: colors.accent }} />
        </div>
      )}

      {/* Audio Track */}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
};
