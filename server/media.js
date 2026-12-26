import fs from 'fs';
import path from 'path';
import { DIRS, getSettings, resolveSafePath, sanitizeHexColor } from './store.js';

export function getMotionAssetsDir(projectId) {
  const dir = path.join(DIRS.motion, projectId, 'assets');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * Copies the brand logo (if present on disk) into the motion project's assets/
 * folder and returns a relative path `./assets/...` that works identically in
 * both HTTP browser preview and headless file:// rendering.
 */
export function syncLogoToAssets(project, assetsDir) {
  const logoRel = project.brand?.logoPath;
  if (!logoRel || typeof logoRel !== 'string') return '';
  const cleaned = logoRel.replace(/\\/g, '/').replace(/^raw\//i, '');
  const absLogo = resolveSafePath(DIRS.raw, path.basename(cleaned));
  if (!absLogo || !fs.existsSync(absLogo) || fs.statSync(absLogo).isDirectory()) return '';

  const ext = path.extname(absLogo) || '.png';
  const destName = `brand-logo${ext}`;
  const destPath = path.join(assetsDir, destName);
  fs.copyFileSync(absLogo, destPath);
  return `./assets/${destName}`;
}

/**
 * Copies any user-selected raw image into the motion project's assets/ folder.
 */
export function syncRawImageToAssets(fileName, assetsDir) {
  if (!fileName || typeof fileName !== 'string') return '';
  const baseName = path.basename(fileName);
  const srcPath = resolveSafePath(DIRS.raw, baseName);
  if (!srcPath || !fs.existsSync(srcPath) || fs.statSync(srcPath).isDirectory()) return '';
  const safeName = baseName.replace(/[^\w.\-\u0600-\u06FF]/g, '_');
  const destPath = path.join(assetsDir, safeName);
  fs.copyFileSync(srcPath, destPath);
  return `./assets/${safeName}`;
}

/**
 * Generates a high-craft procedural SVG artwork tailored to the scene's visualType
 * and brand colors as a zero-dependency fallback when AI image APIs are unavailable.
 */
function buildProceduralSceneSvg({ colors, visualType = 'hero-hook', sceneIndex = 0 }) {
  const p = sanitizeHexColor(colors?.primary, '#0F172A');
  const s = sanitizeHexColor(colors?.secondary, '#1E293B');
  const a = sanitizeHexColor(colors?.accent, '#38BDF8');
  const w = sanitizeHexColor(colors?.warning, '#F43F5E');
  const tp = sanitizeHexColor(colors?.textPrimary, '#F8FAFC');

  const variant = visualType || ['hero-hook', 'product-showcase', 'before-after', 'stat-counter', 'process-flow'][sceneIndex % 5];

  let inner = '';
  if (variant === 'product-showcase' || variant === 'device-mockup') {
    inner = `
      <rect x="190" y="90" width="420" height="620" rx="44" fill="${s}" stroke="${a}" stroke-width="4"/>
      <rect x="215" y="135" width="370" height="530" rx="28" fill="${p}"/>
      <circle cx="400" cy="112" r="6" fill="${a}" opacity="0.7"/>
      <rect x="245" y="175" width="310" height="160" rx="20" fill="url(#accentGrad)" opacity="0.25"/>
      <circle cx="310" cy="255" r="38" fill="${a}" opacity="0.85"/>
      <rect x="370" y="225" width="155" height="18" rx="9" fill="${tp}" opacity="0.9"/>
      <rect x="370" y="258" width="110" height="14" rx="7" fill="${tp}" opacity="0.45"/>
      <rect x="245" y="365" width="145" height="130" rx="20" fill="${s}" stroke="${a}" stroke-opacity="0.4" stroke-width="2"/>
      <rect x="410" y="365" width="145" height="130" rx="20" fill="${s}" stroke="${a}" stroke-opacity="0.4" stroke-width="2"/>
      <rect x="245" y="520" width="310" height="80" rx="20" fill="${a}"/>
    `;
  } else if (variant === 'before-after') {
    inner = `
      <rect x="70" y="160" width="300" height="480" rx="28" fill="${s}" stroke="${w}" stroke-width="3" opacity="0.85"/>
      <rect x="430" y="160" width="300" height="480" rx="28" fill="${s}" stroke="${a}" stroke-width="4"/>
      <line x1="400" y1="120" x2="400" y2="680" stroke="${tp}" stroke-width="3" stroke-dasharray="10 10" opacity="0.5"/>
      <circle cx="220" cy="330" r="56" fill="${w}" opacity="0.2"/>
      <path d="M195 305 L245 355 M245 305 L195 355" stroke="${w}" stroke-width="10" stroke-linecap="round"/>
      <circle cx="580" cy="330" r="56" fill="${a}" opacity="0.25"/>
      <path d="M552 330 L572 350 L612 308" fill="none" stroke="${a}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="120" y="440" width="200" height="16" rx="8" fill="${tp}" opacity="0.35"/>
      <rect x="145" y="476" width="150" height="14" rx="7" fill="${tp}" opacity="0.2"/>
      <rect x="480" y="440" width="200" height="16" rx="8" fill="${tp}" opacity="0.9"/>
      <rect x="505" y="476" width="150" height="14" rx="7" fill="${a}" opacity="0.7"/>
    `;
  } else if (variant === 'stat-counter') {
    inner = `
      <circle cx="400" cy="400" r="240" fill="none" stroke="${s}" stroke-width="26"/>
      <circle cx="400" cy="400" r="240" fill="none" stroke="url(#accentGrad)" stroke-width="26" stroke-dasharray="1100 1508" stroke-linecap="round" transform="rotate(-90 400 400)"/>
      <circle cx="400" cy="400" r="175" fill="${s}" opacity="0.7"/>
      <path d="M270 460 L345 390 L410 425 L525 300" fill="none" stroke="${a}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="525" cy="300" r="14" fill="${tp}" stroke="${a}" stroke-width="6"/>
    `;
  } else if (variant === 'process-flow' || variant === 'feature-grid') {
    inner = `
      <rect x="110" y="140" width="260" height="220" rx="28" fill="${s}" stroke="${a}" stroke-opacity="0.5" stroke-width="3"/>
      <rect x="430" y="140" width="260" height="220" rx="28" fill="${s}" stroke="${a}" stroke-opacity="0.5" stroke-width="3"/>
      <rect x="110" y="420" width="260" height="220" rx="28" fill="${s}" stroke="${a}" stroke-opacity="0.5" stroke-width="3"/>
      <rect x="430" y="420" width="260" height="220" rx="28" fill="url(#accentGrad)" opacity="0.22" stroke="${a}" stroke-width="3"/>
      <circle cx="175" cy="205" r="28" fill="${a}" opacity="0.25"/>
      <circle cx="495" cy="205" r="28" fill="${a}" opacity="0.25"/>
      <circle cx="175" cy="485" r="28" fill="${a}" opacity="0.25"/>
      <circle cx="495" cy="485" r="28" fill="${a}"/>
      <rect x="148" y="265" width="170" height="16" rx="8" fill="${tp}" opacity="0.8"/>
      <rect x="468" y="265" width="170" height="16" rx="8" fill="${tp}" opacity="0.8"/>
      <rect x="148" y="545" width="170" height="16" rx="8" fill="${tp}" opacity="0.8"/>
      <rect x="468" y="545" width="170" height="16" rx="8" fill="${tp}"/>
    `;
  } else {
    inner = `
      <circle cx="400" cy="400" r="260" fill="url(#accentGrad)" opacity="0.16"/>
      <circle cx="400" cy="400" r="180" fill="none" stroke="${a}" stroke-width="3" stroke-dasharray="14 12" opacity="0.6"/>
      <polygon points="400,210 565,305 565,495 400,590 235,495 235,305" fill="${s}" stroke="${a}" stroke-width="4"/>
      <polygon points="400,285 495,340 495,460 400,515 305,460 305,340" fill="url(#accentGrad)" opacity="0.35"/>
      <circle cx="400" cy="400" r="36" fill="${a}"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="45%" r="60%">
      <stop offset="0%" stop-color="${a}" stop-opacity="0.28"/>
      <stop offset="60%" stop-color="${s}" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="${p}" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${a}"/>
      <stop offset="100%" stop-color="${w}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" rx="48" fill="url(#bgGlow)"/>
  <g opacity="0.12" stroke="${tp}" stroke-width="1">
    <line x1="0" y1="200" x2="800" y2="200"/>
    <line x1="0" y1="400" x2="800" y2="400"/>
    <line x1="0" y1="600" x2="800" y2="600"/>
    <line x1="200" y1="0" x2="200" y2="800"/>
    <line x1="400" y1="0" x2="400" y2="800"/>
    <line x1="600" y1="0" x2="600" y2="800"/>
  </g>
  ${inner}
</svg>`;
}

/**
 * Generates an AI image via Gemini or OpenAI when configured, or falls back to
 * a crisp procedural brand-matched SVG artwork.
 */
export async function generateSceneVisual({
  project,
  scene,
  sceneIndex,
  assetsDir,
  forceAi = true,
}) {
  const settings = getSettings();
  const provider = settings.provider;
  const apiKey =
    settings.apiKey ||
    (provider === 'gemini' ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY);

  const colors = project.brand?.colors || {};
  const prompt =
    scene.imagePrompt ||
    `Modern high-contrast promotional motion-graphics visual illustration for: "${scene.onScreenText || scene.title}". Context: ${scene.visualDirection || project.idea}. Color palette: dark ${colors.primary || '#0F172A'} background with vibrant ${colors.accent || '#38BDF8'} highlights. Clean editorial 3D/vector style, no text or watermarks.`;

  const baseName = `scene-${scene.id || sceneIndex + 1}`;

  const isFake = process.env.STUDIO_FAKE_PROVIDERS === '1';

  if (!isFake && forceAi && apiKey && provider === 'gemini') {
    const imageModels = [
      'gemini-2.5-flash-image',
      'gemini-2.0-flash-exp-image-generation',
    ];
    for (const model of imageModels) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseModalities: ['IMAGE'],
            },
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const parts = data.candidates?.[0]?.content?.parts || [];
          const imgPart = parts.find((p) => p.inlineData?.data);
          if (imgPart?.inlineData?.data) {
            const mime = imgPart.inlineData.mimeType || 'image/png';
            const ext = mime.includes('jpeg') || mime.includes('jpg') ? '.jpg' : '.png';
            const fileName = `${baseName}${ext}`;
            const outPath = path.join(assetsDir, fileName);
            fs.writeFileSync(outPath, Buffer.from(imgPart.inlineData.data, 'base64'));
            return {
              relPath: `./assets/${fileName}`,
              publicUrl: `/projects/motion/${project.id}/assets/${fileName}`,
              source: `gemini:${model}`,
            };
          }
        }
      } catch {
        // try next model or fallback
      }
    }
  }

  if (!isFake && forceAi && apiKey && provider === 'openai') {
    try {
      const res = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-image-1',
          prompt,
          size: project.format === 'youtube' ? '1536x1024' : '1024x1024',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const b64 = data.data?.[0]?.b64_json;
        if (b64) {
          const fileName = `${baseName}.png`;
          const outPath = path.join(assetsDir, fileName);
          fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
          return {
            relPath: `./assets/${fileName}`,
            publicUrl: `/projects/motion/${project.id}/assets/${fileName}`,
            source: 'openai:gpt-image-1',
          };
        }
      }
    } catch {
      // fallback to SVG
    }
  }

  // Fallback: procedural brand-matched SVG illustration
  const svgFile = `${baseName}.svg`;
  const svgPath = path.join(assetsDir, svgFile);
  fs.writeFileSync(
    svgPath,
    buildProceduralSceneSvg({
      colors,
      visualType: scene.visualType,
      sceneIndex,
    }),
    'utf-8'
  );
  return {
    relPath: `./assets/${svgFile}`,
    publicUrl: `/projects/motion/${project.id}/assets/${svgFile}`,
    source: 'procedural-svg',
  };
}
