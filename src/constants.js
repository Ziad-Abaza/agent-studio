export const TTS_PROVIDERS = [
  { id: 'gemini', label: 'Gemini 3.8 Flash TTS (صوت طبيعي)' },
];

export const TTS_VOICES = [
  { id: 'Sulafat', label: 'Sulafat — دافئ وطبيعي (Gemini TTS)', lang: 'GEMINI' },
  { id: 'Aoede', label: 'Aoede — حيوي وواضح (Gemini TTS)', lang: 'GEMINI' },
  { id: 'Kore', label: 'Kore — هادئ ومهني (Gemini TTS)', lang: 'GEMINI' },
  { id: 'Charon', label: 'Charon — عميق ورصين (Gemini TTS)', lang: 'GEMINI' },
  { id: 'Puck', label: 'Puck — سريع وحماسي (Gemini TTS)', lang: 'GEMINI' },
  { id: 'Zephyr', label: 'Zephyr — مشرق وسلس (Gemini TTS)', lang: 'GEMINI' },
  { id: 'Fenrir', label: 'Fenrir — قوي وجريء (Gemini TTS)', lang: 'GEMINI' },
];

export const TTS_RATES = [
  { id: '+0%', label: 'طبيعي (0%)' },
];

export const ARABIC_FONTS = ['Cairo', 'Tajawal', 'IBM Plex Sans Arabic', 'Almarai', 'Readex Pro', 'Changa'];
export const LATIN_FONTS = ['Inter', 'JetBrains Mono', 'Space Grotesk', 'Plus Jakarta Sans', 'Roboto'];
export const LOGO_POSITIONS = [
  'الركن العلوي الأيمن',
  'الركن العلوي الأيسر',
  'الركن السفلي الأيمن',
  'الركن السفلي الأيسر',
  'أعلى المنتصف',
];

export const FORMAT_OPTIONS = [
  { id: 'reels', label: 'Reels / Shorts', sub: '1080×1920 (9:16)' },
  { id: 'youtube', label: 'YouTube', sub: '1920×1080 (16:9)' },
  { id: 'both', label: 'كلاهما معاً', sub: '9:16 + 16:9' },
];

export const MODE_OPTIONS = [
  { id: 'full', label: 'إنتاج متكامل', sub: 'موشن + مونتاج + صوت + غلاف' },
  { id: 'motion', label: 'موشن جرافيك', sub: 'مشاهد برمجية متحركة' },
  { id: 'montage', label: 'مونتاج خامات', sub: 'تقطيع كليبات + ترجمة' },
];

export const TONE_OPTIONS = [
  { id: 'educational', label: 'تعليمي واضح' },
  { id: 'energetic', label: 'حماسي وسريع (Reels)' },
  { id: 'storytelling', label: 'قصصي مشوّق' },
  { id: 'corporate', label: 'احترافي رسمي' },
];

export const PROMO_PRESETS = [
  { id: 'general', label: 'محتوى عام / توعوي' },
  { id: 'product-launch', label: 'إطلاق منتج أو خدمة' },
  { id: 'promo-offer', label: 'عرض ترويجي / خصم' },
  { id: 'app-demo', label: 'استعراض تطبيق أو أداة' },
  { id: 'brand-story', label: 'قصة براند / بناء ثقة' },
];

export const BGM_PRESETS = [
  { id: 'none', label: 'بدون موسيقى (أو ملف مخصص من raw/)' },
  { id: 'upbeat-promo', label: 'إيقاع ترويجي حديث (Lyria AI)' },
  { id: 'corporate-tech', label: 'تقني احترافي (Lyria AI)' },
  { id: 'cinematic-ambient', label: 'سينمائي ملهم (Lyria AI)' },
];

export const VISUAL_TYPES = [
  { id: 'hero-hook', label: 'خطاف بصري (Hero Hook)' },
  { id: 'product-showcase', label: 'عرض منتج / إطار (Showcase)' },
  { id: 'before-after', label: 'مقارنة قبل / بعد' },
  { id: 'stat-counter', label: 'عداد إحصائي بارز' },
  { id: 'process-flow', label: 'خطوات متسلسلة' },
  { id: 'feature-grid', label: 'شبكة مميزات' },
  { id: 'cta-outro', label: 'خاتمة ودعوة للإجراء (CTA)' },
];

export const MOTION_THEMES = [
  { id: 'kinetic', label: 'تايبوجرافي حركي', desc: 'تركيز على الكلمات المفتاحية والحركة السريعة' },
  { id: 'minimal', label: 'مينيمال نظيف', desc: 'مساحات واسعة وتدرجات هادئة' },
  { id: 'bold', label: 'جريء وتباين عالٍ', desc: 'عناوين ضخمة وإبراز قوي' },
  { id: 'editorial', label: 'تحريري / وثائقي', desc: 'بطاقات معلومات وإيقاع متزن' },
];

export const FPS_OPTIONS = [24, 30];

export function formatTimecode(sec = 0) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = (s % 60).toFixed(1).padStart(4, '0');
  return `${String(mins).padStart(2, '0')}:${rem}`;
}

export function formatBytes(bytes = 0) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(i > 0 ? 1 : 0)} ${sizes[i]}`;
}
