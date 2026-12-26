import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');

export const DIRS = {
  privateData: path.join(ROOT_DIR, '.studio-data'),
  raw: path.join(ROOT_DIR, 'raw'),
  projects: path.join(ROOT_DIR, 'projects'),
  studioProjects: path.join(ROOT_DIR, 'projects', 'studio-projects'),
  motion: path.join(ROOT_DIR, 'projects', 'motion'),
  montage: path.join(ROOT_DIR, 'projects', 'montage'),
  covers: path.join(ROOT_DIR, 'projects', 'covers'),
  exports: path.join(ROOT_DIR, 'exports'),
  exportsCovers: path.join(ROOT_DIR, 'exports', 'covers'),
  exportsReels: path.join(ROOT_DIR, 'exports', 'reels-1080x1920'),
  exportsYoutube: path.join(ROOT_DIR, 'exports', 'youtube-1920x1080'),
  exportsCapcut: path.join(ROOT_DIR, 'exports', 'capcut-bundle'),
};

export function ensureDirs() {
  Object.values(DIRS).forEach((dir) => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
}

const SETTINGS_FILE = path.join(DIRS.privateData, 'settings.json');
const LEGACY_SETTINGS_FILE = path.join(DIRS.studioProjects, 'settings.json');
const MASTER_KEY_FILE = path.join(DIRS.privateData, '.master.key');
const ENV_FILE = path.join(ROOT_DIR, '.env');
const ENC_PREFIX = 'enc:v1:';

export function loadEnv() {
  if (fs.existsSync(ENV_FILE) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(ENV_FILE);
  }
}

loadEnv();

function setEnvVar(key, value) {
  const cleanVal = String(value || '').replace(/[\r\n]/g, '').trim();
  if (cleanVal) {
    process.env[key] = cleanVal;
  } else {
    delete process.env[key];
  }

  const lines = fs.existsSync(ENV_FILE)
    ? fs.readFileSync(ENV_FILE, 'utf-8').split(/\r?\n/)
    : [];
  const filtered = lines.filter((line) => !new RegExp(`^\\s*${key}\\s*=`).test(line));
  if (cleanVal) {
    filtered.push(`${key}=${cleanVal}`);
  }
  const content = filtered.filter((l, i, arr) => !(i === arr.length - 1 && l === '')).join('\n') + '\n';
  fs.writeFileSync(ENV_FILE, content, { encoding: 'utf-8', mode: 0o600 });
}

function getEnvKeyName(provider) {
  return provider === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY';
}

function getMasterKeyIfExists() {
  if (process.env.STUDIO_SECRET_KEY) {
    return crypto.createHash('sha256').update(process.env.STUDIO_SECRET_KEY).digest();
  }
  if (fs.existsSync(MASTER_KEY_FILE)) {
    const hex = fs.readFileSync(MASTER_KEY_FILE, 'utf-8').trim();
    if (/^[0-9a-f]{64}$/i.test(hex)) {
      return Buffer.from(hex, 'hex');
    }
  }
  return null;
}

function decryptLegacySecret(value) {
  if (!value || typeof value !== 'string') return '';
  if (!value.startsWith(ENC_PREFIX)) return value;
  try {
    const parts = value.slice(ENC_PREFIX.length).split(':');
    if (parts.length !== 3) return '';
    const [ivHex, tagHex, dataHex] = parts;
    const key = getMasterKeyIfExists();
    if (!key) return '';
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function isValidId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
}

export function resolveSafePath(baseDir, untrustedPath) {
  if (!untrustedPath || typeof untrustedPath !== 'string') return null;
  const base = path.resolve(baseDir);
  const target = path.resolve(base, untrustedPath);
  if (target !== base && !target.startsWith(base + path.sep)) return null;
  return target;
}

export function sanitizeHexColor(val, fallback = '#0F172A') {
  return typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val.trim())
    ? val.trim()
    : fallback;
}

export function sanitizeSettingsForClient(settings) {
  const { apiKey, ...safe } = settings || {};
  const hasKey = Boolean(apiKey);
  return {
    ...safe,
    hasApiKey: hasKey,
    apiKeyMasked: hasKey ? `••••${String(apiKey).slice(-4)}` : '',
  };
}

function migrateLegacySettingsIfNeeded() {
  if (fs.existsSync(LEGACY_SETTINGS_FILE)) {
    try {
      const raw = JSON.parse(fs.readFileSync(LEGACY_SETTINGS_FILE, 'utf-8'));
      if (!fs.existsSync(SETTINGS_FILE)) {
        saveSettings(raw);
      }
      fs.unlinkSync(LEGACY_SETTINGS_FILE);
    } catch {
      // Ignore migration errors
    }
  }

  if (fs.existsSync(SETTINGS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'));
      if (parsed.apiKey) {
        const plain = decryptLegacySecret(parsed.apiKey);
        const envKey = getEnvKeyName(parsed.provider);
        if (plain && !process.env[envKey]) {
          setEnvVar(envKey, plain);
        }
        const { apiKey: _removed, ...clean } = parsed;
        fs.writeFileSync(SETTINGS_FILE, JSON.stringify(clean, null, 2), { encoding: 'utf-8', mode: 0o600 });
      }
    } catch {
      // Ignore migration errors
    }
  }
}

export function getSettings() {
  ensureDirs();
  migrateLegacySettingsIfNeeded();
  const defaults = {
    provider: 'local', // 'local' | 'gemini' | 'openai'
    model: 'gemini-3-flash-preview',
    ttsProvider: 'gemini',
    ttsVoice: 'Sulafat',
    ttsRate: '+0%',
    ttsStyle: 'warm, casual, conversational Egyptian Arabic',
  };
  let stored = {};
  if (fs.existsSync(SETTINGS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'));
      const { apiKey: _ignored, ...safeStored } = parsed || {};
      stored = safeStored;
    } catch {
      stored = {};
    }
  }
  const merged = { ...defaults, ...stored };
  const envKeyName = getEnvKeyName(merged.provider);
  const apiKey = process.env[envKeyName] || '';
  return {
    ...merged,
    apiKey,
  };
}

export function saveSettings(newSettings = {}) {
  ensureDirs();
  const current = getSettings();
  const allowed = ['provider', 'model', 'ttsProvider', 'ttsVoice', 'ttsRate', 'ttsStyle'];
  const merged = {
    provider: current.provider,
    model: current.model,
    ttsProvider: current.ttsProvider,
    ttsVoice: current.ttsVoice,
    ttsRate: current.ttsRate,
    ttsStyle: current.ttsStyle,
  };
  for (const field of allowed) {
    if (newSettings[field] !== undefined) {
      merged[field] = newSettings[field];
    }
  }

  const envKeyName = getEnvKeyName(merged.provider);
  if (newSettings.clearApiKey === true) {
    setEnvVar(envKeyName, '');
  } else if (
    typeof newSettings.apiKey === 'string' &&
    newSettings.apiKey.trim() &&
    !newSettings.apiKey.startsWith('••••')
  ) {
    setEnvVar(envKeyName, newSettings.apiKey.trim());
  }

  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(merged, null, 2), { encoding: 'utf-8', mode: 0o600 });
  return {
    ...merged,
    apiKey: process.env[envKeyName] || '',
  };
}

export function parseBrandMd() {
  const brandPath = path.join(ROOT_DIR, 'brand.md');
  const defaults = {
    channelName: 'Agent Studio',
    logoPath: 'raw/logo.png',
    logoPosition: 'الركن العلوي الأيمن',
    cta: 'تابعنا للمزيد من المحتوى',
    colors: {
      primary: '#0F172A',
      secondary: '#1E293B',
      accent: '#38BDF8',
      textPrimary: '#F8FAFC',
      textSecondary: '#94A3B8',
      warning: '#F43F5E',
    },
    fonts: {
      arabic: 'Cairo',
      latin: 'Inter',
    },
    rawMarkdown: '',
  };

  if (!fs.existsSync(brandPath)) return defaults;
  const md = fs.readFileSync(brandPath, 'utf-8');
  defaults.rawMarkdown = md;

  const extractHex = (labelRegex, fallback) => {
    const match = md.match(labelRegex);
    return match ? match[1] : fallback;
  };

  defaults.colors.primary = extractHex(/Primary\):\*\*\s*`?(#[0-9A-Fa-f]{6})`?/i, defaults.colors.primary);
  defaults.colors.secondary = extractHex(/Secondary\):\*\*\s*`?(#[0-9A-Fa-f]{6})`?/i, defaults.colors.secondary);
  defaults.colors.accent = extractHex(/Accent\):\*\*\s*`?(#[0-9A-Fa-f]{6})`?/i, defaults.colors.accent);
  defaults.colors.textPrimary = extractHex(/النص الأساسي:\*\*\s*`?(#[0-9A-Fa-f]{6})`?/i, defaults.colors.textPrimary);
  defaults.colors.textSecondary = extractHex(/النص الثانوي:\*\*\s*`?(#[0-9A-Fa-f]{6})`?/i, defaults.colors.textSecondary);
  defaults.colors.warning = extractHex(/التنبيه.*?:\*\*\s*`?(#[0-9A-Fa-f]{6})`?/i, defaults.colors.warning);

  const channelMatch = md.match(/اسم القناة \/ البراند:\*\*\s*(.+)/);
  if (channelMatch && !channelMatch[1].includes('[أدخل')) {
    defaults.channelName = channelMatch[1].trim();
  }
  const logoPathMatch = md.match(/اللوجو:\*\*\s*`([^`]+)`/);
  if (logoPathMatch) {
    defaults.logoPath = logoPathMatch[1].trim();
  }
  const logoPosMatch = md.match(/موقع اللوجو الثابت في الأغلفة والفيديوهات:\*\*\s*(.+)/);
  if (logoPosMatch) {
    defaults.logoPosition = logoPosMatch[1].trim();
  }
  const ctaMatch = md.match(/السطر الختامي \(CTA\):\*\*\s*(.+)/);
  if (ctaMatch && !ctaMatch[1].includes('[مثال')) {
    defaults.cta = ctaMatch[1].trim();
  }
  const arFontMatch = md.match(/الخط العربي الأساسي:\*\*\s*`([^`]+)`/);
  if (arFontMatch) {
    defaults.fonts.arabic = arFontMatch[1].trim();
  }
  const latinFontMatch = md.match(/الخط الإنجليزي \/ الأرقام:\*\*\s*`([^`]+)`/);
  if (latinFontMatch) {
    defaults.fonts.latin = latinFontMatch[1].trim();
  }

  return defaults;
}

export function saveBrandMd(brandData = {}) {
  const brandPath = path.join(ROOT_DIR, 'brand.md');
  const cleanLine = (val, fallback) =>
    String(val || fallback).replace(/[\r\n`]/g, ' ').trim() || fallback;
  const rawLogo = String(brandData.logoPath || 'raw/logo.png').replace(/\\/g, '/').trim();
  const logoFile = path.basename(rawLogo.replace(/^raw\//i, '')) || 'logo.png';
  const safeLogoPath = `raw/${logoFile.replace(/[^\w.\-\u0600-\u06FF]/g, '_')}`;

  const content = `# هوية البراند (Brand Guidelines)

> املأ هذا الملف مرة واحدة ليلتزم الوكيل بألوانك وخطوطك وهويتك البصرية في كل مشروع (موشن، مونتاج، وأغلفة).

## 1. الهوية الأساسية
- **اسم القناة / البراند:** ${cleanLine(brandData.channelName, 'Agent Studio')}
- **اللوجو:** \`${safeLogoPath}\` (أو المسار الفعلي لملف اللوجو الشفاف PNG/SVG)
- **موقع اللوجو الثابت في الأغلفة والفيديوهات:** ${cleanLine(brandData.logoPosition, 'الركن العلوي الأيمن')}
- **السطر الختامي (CTA):** ${cleanLine(brandData.cta, 'تابعنا للمزيد')}

## 2. الألوان (Hex Codes)
- **اللون الأساسي (Primary):** \`${sanitizeHexColor(brandData.colors?.primary, '#0F172A')}\`
- **اللون الثانوي (Secondary):** \`${sanitizeHexColor(brandData.colors?.secondary, '#1E293B')}\`
- **لون التمييز / الإبراز (Accent):** \`${sanitizeHexColor(brandData.colors?.accent, '#38BDF8')}\`
- **لون النص الأساسي:** \`${sanitizeHexColor(brandData.colors?.textPrimary, '#F8FAFC')}\`
- **لون النص الثانوي:** \`${sanitizeHexColor(brandData.colors?.textSecondary, '#94A3B8')}\`
- **لون التحذير / التنبيه (اختياري):** \`${sanitizeHexColor(brandData.colors?.warning, '#F43F5E')}\`

## 3. الخطوط (Typography)
- **الخط العربي الأساسي:** \`${cleanLine(brandData.fonts?.arabic, 'Cairo')}\` (أوزان: Bold \`700\`, ExtraBold \`800\`, Black \`900\`)
- **الخط الإنجليزي / الأرقام:** \`${cleanLine(brandData.fonts?.latin, 'Inter')}\` أو \`JetBrains Mono\`
- **أحجام مقترحة (1080×1920):**
  - العنوان الرئيسي: \`72px - 96px\`
  - الكابشن: \`48px - 56px\`

## 4. أسلوب الكابشن (Captions Style)
- **النوع:** كلمة بكلمة (Word-by-Word) متزامن مع الصوت، أو أسطر قصيرة (حد أقصى 7 كلمات).
- **الموضع:** الثلث السفلي مع ترك هامش أمان (\`padding-bottom: 280px\` في 1080×1920 لتجنب أزرار تيك توك/ريلز).
- **التنسيق:** خط \`Cairo\` عريض أبيض (\`#FFFFFF\`) بحواف داكنة (\`stroke\` / \`text-shadow\` أسود) مع تمييز الكلمة المنطوقة بلون الـ Accent.
`;
  fs.writeFileSync(brandPath, content, 'utf-8');
  return parseBrandMd();
}

export function listRawAssets() {
  ensureDirs();
  const files = fs.readdirSync(DIRS.raw).filter((f) => f !== '.gitkeep' && f !== 'README.md');
  return files.map((name) => {
    const fullPath = path.join(DIRS.raw, name);
    const stat = fs.statSync(fullPath);
    const ext = path.extname(name).toLowerCase();
    let type = 'other';
    if (['.mp4', '.mov', '.webm', '.mkv'].includes(ext)) type = 'video';
    else if (['.mp3', '.wav', '.m4a', '.aac', '.ogg'].includes(ext)) type = 'audio';
    else if (['.png', '.jpg', '.jpeg', '.webp', '.svg'].includes(ext)) type = 'image';

    return {
      name,
      url: `/raw/${encodeURIComponent(name)}`,
      size: stat.size,
      type,
      updatedAt: stat.mtime.toISOString(),
    };
  });
}

export function deleteRawAsset(name) {
  ensureDirs();
  const safeName = path.basename(String(name || ''));
  if (!safeName || safeName === '.gitkeep' || safeName === 'README.md') return false;
  const fullPath = resolveSafePath(DIRS.raw, safeName);
  if (fullPath && fs.existsSync(fullPath) && !fs.statSync(fullPath).isDirectory()) {
    fs.unlinkSync(fullPath);
    return true;
  }
  return false;
}

export function listProjects() {
  ensureDirs();
  const entries = fs.readdirSync(DIRS.studioProjects, { withFileTypes: true });
  const projects = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const pFile = path.join(DIRS.studioProjects, entry.name, 'project.json');
    if (fs.existsSync(pFile)) {
      try {
        projects.push(JSON.parse(fs.readFileSync(pFile, 'utf-8')));
      } catch {
        // skip corrupted
      }
    }
  }
  return projects.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export function getProject(id) {
  if (!isValidId(id)) return null;
  const pFile = path.join(DIRS.studioProjects, id, 'project.json');
  if (!fs.existsSync(pFile)) return null;
  return JSON.parse(fs.readFileSync(pFile, 'utf-8'));
}

export function createProject(payload) {
  ensureDirs();
  const id = `vid-${Date.now().toString(36)}`;
  const now = new Date().toISOString();
  const brand = parseBrandMd();

  const settings = getSettings();

  const project = {
    id,
    title: payload.title?.trim() || 'مشروع فيديو جديد',
    idea: payload.idea?.trim() || '',
    script: payload.script?.trim() || '',
    audience: payload.audience?.trim() || '',
    tone: payload.tone || 'educational',
    promoPreset: payload.promoPreset || 'general',
    hashtags: payload.hashtags?.trim() || '',
    format: payload.format || 'reels', // 'reels' (1080x1920) | 'youtube' (1920x1080) | 'both'
    mode: payload.mode || 'full', // 'full' | 'motion' | 'montage'
    targetDuration: Number(payload.targetDuration) || 45,
    approvalMode: payload.approvalMode || 'manual', // 'manual' | 'auto'
    ttsVoice: payload.ttsVoice || settings.ttsVoice || 'Sulafat',
    ttsRate: payload.ttsRate || settings.ttsRate || '+0%',
    audioSettings: payload.audioSettings || {
      bgmPreset: 'none',
      bgmVolume: 0.18,
      customBgmAsset: '',
    },
    selectedAssets: payload.selectedAssets || [],
    brand: payload.brand || brand,
    motionSettings: payload.motionSettings || {
      theme: 'kinetic',
      animationSpeed: 'normal',
      showProgressBar: true,
      showSceneBadge: true,
      autoGenerateImages: true,
      useAiChoreography: true,
    },
    renderSettings: payload.renderSettings || {
      fps: 24,
      burnSubtitles: true,
      showLogo: true,
      subtitleFontSize: 52,
      subtitlePosition: 'bottom',
    },
    coverOverrides: payload.coverOverrides || {
      headline: '',
      subheadline: '',
      badge: '',
      metricValue: '',
      metricLabel: '',
    },
    status: 'draft', // 'draft' | 'running' | 'paused' | 'waiting_approval' | 'completed' | 'error'
    currentStage: 'planning',
    stages: {
      planning: { status: 'pending', updatedAt: null, output: null, error: null },
      motion: { status: 'pending', updatedAt: null, output: null, error: null },
      montage: { status: 'pending', updatedAt: null, output: null, error: null },
      covers: { status: 'pending', updatedAt: null, output: null, error: null },
      export: { status: 'pending', updatedAt: null, output: null, error: null },
    },
    selectedCover: 1,
    analytics: {
      retention3s: null,
      completionRate: null,
      notes: '',
      recordedAt: null,
    },
    logs: [
      {
        id: `log-${Date.now()}`,
        time: now,
        stage: 'system',
        level: 'info',
        message: 'تم إنشاء مشروع الفيديو بنجاح. جاهز لبدء مراحل الإنتاج.',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  saveProject(project);
  return project;
}

export function saveProject(project) {
  if (!project || !isValidId(project.id)) {
    throw new Error('Invalid project id');
  }
  const dir = path.join(DIRS.studioProjects, project.id);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  project.updatedAt = new Date().toISOString();
  fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 2), 'utf-8');
  return project;
}

export function deleteProject(id) {
  if (!isValidId(id)) return false;
  const dir = path.join(DIRS.studioProjects, id);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
    return true;
  }
  return false;
}

export function appendLog(project, stage, message, level = 'info') {
  project.logs = project.logs || [];
  project.logs.push({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: new Date().toISOString(),
    stage,
    level,
    message,
  });
  if (project.logs.length > 200) {
    project.logs = project.logs.slice(-200);
  }
}

export function getPerformanceLessons() {
  const projects = listProjects();
  const withMetrics = projects.filter(
    (p) =>
      p.analytics &&
      (typeof p.analytics.retention3s === 'number' || typeof p.analytics.completionRate === 'number')
  );
  if (withMetrics.length === 0) return [];

  return withMetrics.slice(0, 8).map((p) => ({
    title: p.title,
    hook: p.stages?.planning?.output?.hook || p.stages?.writer?.output?.chosen_hook || '',
    retention3s: p.analytics.retention3s,
    completionRate: p.analytics.completionRate,
    notes: p.analytics.notes || '',
  }));
}
