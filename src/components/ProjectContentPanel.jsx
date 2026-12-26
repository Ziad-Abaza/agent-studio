import React, { useState, useEffect } from 'react';
import {
  Save,
  Smartphone,
  Monitor,
  Layers,
  Clock,
  Volume2,
  Palette,
  Film,
  Check,
  RotateCcw,
  Sparkles,
  Sliders,
  Settings2,
  Hash,
  Users,
  Type,
  Image as ImageIcon,
} from 'lucide-react';
import {
  FORMAT_OPTIONS,
  MODE_OPTIONS,
  TONE_OPTIONS,
  TTS_VOICES,
  ARABIC_FONTS,
  LATIN_FONTS,
  LOGO_POSITIONS,
  FPS_OPTIONS,
} from '../constants';

export default function ProjectContentPanel({
  project,
  assets,
  globalBrand,
  onSave,
  onSaveAndRunPlanning,
  onDirtyChange,
}) {
  const [form, setForm] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sectionTab, setSectionTab] = useState('content'); // 'content' | 'production' | 'brand' | 'assets'

  const buildFormFromProject = (proj) => ({
    title: proj.title || '',
    idea: proj.idea || '',
    script: proj.script || '',
    audience: proj.audience || '',
    tone: proj.tone || 'educational',
    promoPreset: proj.promoPreset || 'general',
    hashtags: proj.hashtags || '',
    format: proj.format || 'reels',
    mode: proj.mode || 'full',
    targetDuration: proj.targetDuration || 45,
    approvalMode: proj.approvalMode || 'manual',
    ttsVoice: proj.ttsVoice || 'Sulafat',
    selectedAssets: proj.selectedAssets || [],
    brand: proj.brand || globalBrand || {},
    audioSettings: {
      bgmPreset: proj.audioSettings?.bgmPreset || 'none',
      bgmVolume: proj.audioSettings?.bgmVolume ?? 0.18,
    },
    motionSettings: proj.motionSettings || {
      theme: 'kinetic',
      animationSpeed: 'normal',
      showProgressBar: true,
      showSceneBadge: true,
    },
    coverOverrides: proj.coverOverrides || {},
    renderSettings: {
      fps: proj.renderSettings?.fps || 24,
      burnSubtitles: proj.renderSettings?.burnSubtitles !== false,
      showLogo: proj.renderSettings?.showLogo !== false,
      subtitleFontSize: proj.renderSettings?.subtitleFontSize || 52,
      subtitlePosition: proj.renderSettings?.subtitlePosition || 'bottom',
    },
  });

  useEffect(() => {
    if (!project) return;
    setForm(buildFormFromProject(project));
    setDirty(false);
    onDirtyChange?.(false);
  }, [project, globalBrand]);

  // Jakob's Law: Ctrl+S / Cmd+S saves changes immediately
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (dirty && !saving && form) {
          setSaving(true);
          Promise.resolve(onSave(form))
            .then(() => {
              setDirty(false);
              onDirtyChange?.(false);
            })
            .finally(() => setSaving(false));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dirty, saving, form, onSave, onDirtyChange]);

  if (!form) return null;

  const markDirty = (val) => {
    setDirty(val);
    onDirtyChange?.(val);
  };

  const update = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    markDirty(true);
  };

  const updateRender = (patch) => {
    setForm((prev) => ({
      ...prev,
      renderSettings: { ...prev.renderSettings, ...patch },
    }));
    markDirty(true);
  };

  const updateBrand = (patch) => {
    setForm((prev) => ({
      ...prev,
      brand: { ...prev.brand, ...patch },
    }));
    markDirty(true);
  };

  const handleDiscard = () => {
    if (!project) return;
    setForm(buildFormFromProject(project));
    markDirty(false);
  };

  const toggleAsset = (name) => {
    const exists = form.selectedAssets.includes(name);
    update({
      selectedAssets: exists
        ? form.selectedAssets.filter((a) => a !== name)
        : [...form.selectedAssets, name],
    });
  };

  const resetBrandToGlobal = () => {
    if (!globalBrand) return;
    update({ brand: structuredClone(globalBrand) });
  };

  const handleSave = async (runPlanning = false) => {
    setSaving(true);
    try {
      await onSave(form);
      markDirty(false);
      if (runPlanning && onSaveAndRunPlanning) {
        await onSaveAndRunPlanning();
      }
    } finally {
      setSaving(false);
    }
  };

  const formatIcons = { reels: Smartphone, youtube: Monitor, both: Layers };
  const scriptLines = form.script.split('\n').filter((l) => l.trim()).length;
  const wordCount = form.script.trim() ? form.script.trim().split(/\s+/).length : 0;
  const estSeconds = Math.round(wordCount / 2.2);
  const durationDelta = estSeconds - (Number(form.targetDuration) || 45);
  const c = form.brand?.colors || {};

  const SECTION_TABS = [
    { id: 'content', label: 'السيناريو والمحتوى', icon: Type },
    { id: 'production', label: 'الإخراج والصوت والتصيير', icon: Settings2 },
    { id: 'brand', label: 'الهوية البصرية', icon: Palette },
    { id: 'assets', label: `الخامات (${form.selectedAssets.length})`, icon: Film },
  ];

  return (
    <div className="space-y-5">
      {/* Top Sticky Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-studio-s1 border border-studio-border-subtle p-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Sliders className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">مركز التحكم الكامل في المحتوى والإعدادات</h3>
            <p className="text-xs text-studio-secondary">
              تحكم كامل في السيناريو، النبرة، الأبعاد، إعدادات التصيير، التعليق الصوتي، والهوية البصرية لهذا المشروع.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {dirty && (
            <>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
                تغييرات غير محفوظة
              </span>
              <button
                type="button"
                onClick={handleDiscard}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-studio-s2 hover:bg-slate-800 border border-studio-border-subtle text-xs font-semibold text-slate-300 hover:text-white transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تراجع</span>
              </button>
            </>
          )}
          <button
            onClick={() => handleSave(false)}
            disabled={saving || !dirty}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-studio-s2 hover:bg-slate-800 border border-studio-border-subtle text-xs font-bold text-white disabled:opacity-40 transition"
          >
            <Save className="w-3.5 h-3.5 text-cyan-400" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
          </button>
          <button
            onClick={() => handleSave(true)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent text-xs font-bold transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>حفظ وإعادة التخطيط</span>
          </button>
        </div>
      </div>

      {/* Miller's Law: Chunk settings into 4 focused tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-studio-s1 p-1.5 rounded-2xl border border-studio-border-subtle">
        {SECTION_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = sectionTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                active
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                  : 'text-studio-secondary hover:text-white hover:bg-studio-s2 border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {sectionTab === 'content' && (
        <div className="max-w-4xl">
          <section className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">المحتوى والتوجيه الإبداعي</h4>
              {wordCount > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-studio-secondary">
                    {wordCount} كلمة • ~{estSeconds}s إلقاء
                  </span>
                  {Math.abs(durationDelta) > 8 && (
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${
                        durationDelta > 0
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                      }`}
                    >
                      {durationDelta > 0 ? `+${durationDelta}s أطول من الهدف` : `${Math.abs(durationDelta)}s أقصر من الهدف`}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">عنوان المشروع</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => update({ title: e.target.value })}
                  className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3.5 py-2.5 text-sm text-white focus:border-studio-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" /> المدة المستهدفة (ث)
                  </span>
                </label>
                <input
                  type="number"
                  min={10}
                  max={600}
                  value={form.targetDuration}
                  onChange={(e) => update({ targetDuration: Number(e.target.value) || 45 })}
                  className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3.5 py-2.5 text-sm font-mono text-white focus:border-studio-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-cyan-400" /> الجمهور المستهدف
                  </span>
                </label>
                <input
                  type="text"
                  value={form.audience}
                  onChange={(e) => update({ audience: e.target.value })}
                  placeholder="مثال: رواد الأعمال وصناع المحتوى..."
                  className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3.5 py-2 text-xs text-white placeholder:text-studio-muted focus:border-studio-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">نبرة وأسلوب الإلقاء</label>
                <select
                  value={form.tone}
                  onChange={(e) => update({ tone: e.target.value })}
                  className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-2 text-xs text-white focus:border-studio-accent focus:outline-none"
                >
                  {TONE_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">الفكرة والرسالة الأساسية</label>
              <textarea
                rows={3}
                value={form.idea}
                onChange={(e) => update({ idea: e.target.value })}
                placeholder="اشرح فكرة الفيديو، الرسالة الأساسية، وأسلوب التقديم..."
                className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3.5 py-2.5 text-sm text-white placeholder:text-studio-muted focus:border-studio-accent focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-300">النص / السيناريو (كل سطر = مشهد أو جملة)</label>
                <span className="text-[11px] font-mono text-studio-secondary">{scriptLines} أسطر</span>
              </div>
              <textarea
                rows={7}
                value={form.script}
                onChange={(e) => update({ script: e.target.value })}
                placeholder="اكتب السيناريو هنا... اتركه فارغاً ليقوم وكيل التخطيط بكتابته تلقائياً."
                className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3.5 py-2.5 text-sm text-white placeholder:text-studio-muted leading-relaxed focus:border-studio-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                <span className="inline-flex items-center gap-1">
                  <Hash className="w-3.5 h-3.5 text-cyan-400" /> الكلمات المفتاحية والهاشتاجات للنشر
                </span>
              </label>
              <input
                type="text"
                value={form.hashtags}
                onChange={(e) => update({ hashtags: e.target.value })}
                placeholder="#ذكاء_اصطناعي #محتوى #ريلز"
                className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3.5 py-2 text-xs text-cyan-300 placeholder:text-studio-muted focus:border-studio-accent focus:outline-none"
              />
            </div>
          </section>
        </div>
      )}

      {sectionTab === 'assets' && (
        <div className="max-w-4xl">
          {/* Attached Assets */}
          <section className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
                الخامات المرتبطة بالمشروع ({form.selectedAssets.length})
              </h4>
              <span className="text-[11px] text-studio-secondary font-mono">raw/</span>
            </div>

            {assets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-studio-border-subtle p-5 text-center text-xs text-studio-muted">
                لا توجد ملفات في مكتبة الخامات. انتقل لتبويب «مكتبة الخامات» لرفع فيديوهات أو صور أو ملفات صوت.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {assets.map((asset) => {
                  const selected = form.selectedAssets.includes(asset.name);
                  return (
                    <button
                      type="button"
                      key={asset.name}
                      onClick={() => toggleAsset(asset.name)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-right transition ${
                        selected
                          ? 'bg-cyan-500/15 border-cyan-500/60 text-white'
                          : 'bg-studio-recessed border-studio-border-subtle text-studio-secondary hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Film className="w-3.5 h-3.5 shrink-0 text-cyan-400" />
                        <span className="text-xs font-medium truncate">{asset.name}</span>
                      </div>
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                          selected ? 'bg-cyan-500 text-slate-950' : 'border border-slate-700'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {sectionTab === 'production' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-cyan-400" />
              <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">الصيغة وإعدادات التصيير</h4>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">أبعاد التصدير</label>
              <div className="grid grid-cols-3 gap-2">
                {FORMAT_OPTIONS.map((opt) => {
                  const Icon = formatIcons[opt.id];
                  const active = form.format === opt.id;
                  return (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => update({ format: opt.id })}
                      className={`p-2.5 rounded-xl border text-center transition ${
                        active
                          ? 'bg-cyan-500/15 border-cyan-500 text-cyan-200'
                          : 'bg-studio-recessed border-studio-border-subtle text-studio-secondary hover:border-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4 mx-auto mb-1" />
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className="text-[10px] opacity-75 font-mono">{opt.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">نوع الإنتاج</label>
              <div className="grid grid-cols-3 gap-2">
                {MODE_OPTIONS.map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => update({ mode: m.id })}
                    className={`p-2.5 rounded-xl border text-right transition ${
                      form.mode === m.id
                        ? 'bg-cyan-500/15 border-cyan-500 text-cyan-200'
                        : 'bg-studio-recessed border-studio-border-subtle text-studio-secondary hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold">{m.label}</div>
                    <div className="text-[10px] opacity-75 mt-0.5">{m.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">أسلوب المراجعة</label>
                <select
                  value={form.approvalMode}
                  onChange={(e) => update({ approvalMode: e.target.value })}
                  className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-2 text-xs text-white focus:border-studio-accent focus:outline-none"
                >
                  <option value="manual">موافقة بين المراحل</option>
                  <option value="auto">تشغيل تلقائي بالكامل</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">معدل الإطارات (FPS)</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {FPS_OPTIONS.map((fps) => (
                    <button
                      type="button"
                      key={fps}
                      onClick={() => updateRender({ fps })}
                      className={`py-2 rounded-xl border font-mono text-xs font-bold transition ${
                        form.renderSettings.fps === fps
                          ? 'bg-cyan-500/15 border-cyan-500 text-cyan-200'
                          : 'bg-studio-recessed border-studio-border-subtle text-studio-secondary'
                      }`}
                    >
                      {fps} fps
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="flex items-center justify-between p-2.5 rounded-xl bg-studio-recessed border border-studio-border-subtle cursor-pointer">
                <span className="text-xs text-slate-300">حرق الترجمة على الفيديو</span>
                <input
                  type="checkbox"
                  checked={form.renderSettings.burnSubtitles}
                  onChange={(e) => updateRender({ burnSubtitles: e.target.checked })}
                  className="accent-cyan-500 w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between p-2.5 rounded-xl bg-studio-recessed border border-studio-border-subtle cursor-pointer">
                <span className="text-xs text-slate-300">إظهار شعار القناة</span>
                <input
                  type="checkbox"
                  checked={form.renderSettings.showLogo}
                  onChange={(e) => updateRender({ showLogo: e.target.checked })}
                  className="accent-cyan-500 w-4 h-4"
                />
              </label>
            </div>

            {form.renderSettings.burnSubtitles && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">حجم خط الترجمة ({form.renderSettings.subtitleFontSize}px)</label>
                  <input
                    type="range"
                    min="32"
                    max="72"
                    step="2"
                    value={form.renderSettings.subtitleFontSize}
                    onChange={(e) => updateRender({ subtitleFontSize: Number(e.target.value) })}
                    className="w-full accent-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">موضع الترجمة</label>
                  <select
                    value={form.renderSettings.subtitlePosition}
                    onChange={(e) => updateRender({ subtitlePosition: e.target.value })}
                    className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-1.5 text-xs text-white focus:border-studio-accent focus:outline-none"
                  >
                    <option value="bottom">أسفل الشاشة</option>
                    <option value="middle">منتصف الشاشة</option>
                    <option value="top">أعلى الشاشة</option>
                  </select>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-cyan-400" />
              <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">التعليق الصوتي (Neural TTS)</h4>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">المعلق الصوتي</label>
              <select
                value={form.ttsVoice}
                onChange={(e) => update({ ttsVoice: e.target.value })}
                className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-2.5 text-xs text-white focus:border-studio-accent focus:outline-none"
              >
                {TTS_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
            </div>
          </section>
        </div>
      )}

      {sectionTab === 'brand' && (
        <div className="max-w-3xl">
          <section className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-cyan-400" />
                <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">هوية المشروع البصرية</h4>
              </div>
              <button
                type="button"
                onClick={resetBrandToGlobal}
                className="inline-flex items-center gap-1 text-[11px] text-studio-secondary hover:text-cyan-300"
              >
                <RotateCcw className="w-3 h-3" />
                <span>استعادة الهوية العامة</span>
              </button>
            </div>

            {/* Mini Live Brand Swatch */}
            <div
              className="rounded-xl p-3 border border-studio-border-subtle flex items-center justify-between"
              style={{ background: `linear-gradient(135deg, ${c.primary || '#0F172A'}, ${c.secondary || '#1E293B'})` }}
            >
              <div>
                <div className="text-xs font-black" style={{ color: c.textPrimary || '#F8FAFC' }}>
                  {form.brand?.channelName || 'Agent Studio'}
                </div>
                <div className="text-[10px]" style={{ color: c.textSecondary || '#94A3B8' }}>
                  {form.brand?.cta || 'تابعنا للمزيد'}
                </div>
              </div>
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                style={{ backgroundColor: c.accent || '#38BDF8', color: c.primary || '#0F172A' }}
              >
                {form.brand?.fonts?.arabic || 'Cairo'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-studio-secondary mb-1">اسم القناة</label>
                <input
                  type="text"
                  value={form.brand?.channelName || ''}
                  onChange={(e) => updateBrand({ channelName: e.target.value })}
                  className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-studio-secondary mb-1">السطر الختامي (CTA)</label>
                <input
                  type="text"
                  value={form.brand?.cta || ''}
                  onChange={(e) => updateBrand({ cta: e.target.value })}
                  className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-studio-secondary mb-1">
                  <span className="inline-flex items-center gap-1"><Type className="w-3 h-3" /> الخط العربي</span>
                </label>
                <select
                  value={form.brand?.fonts?.arabic || 'Cairo'}
                  onChange={(e) =>
                    updateBrand({ fonts: { ...(form.brand?.fonts || {}), arabic: e.target.value } })
                  }
                  className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-2.5 py-1.5 text-xs text-white"
                >
                  {ARABIC_FONTS.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-studio-secondary mb-1">
                  <span className="inline-flex items-center gap-1"><ImageIcon className="w-3 h-3" /> موقع اللوجو</span>
                </label>
                <select
                  value={form.brand?.logoPosition || LOGO_POSITIONS[0]}
                  onChange={(e) => updateBrand({ logoPosition: e.target.value })}
                  className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-2.5 py-1.5 text-xs text-white"
                >
                  {LOGO_POSITIONS.map((pos) => (
                    <option key={pos} value={pos}>{pos}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              {[
                { key: 'primary', label: 'الأساسي' },
                { key: 'secondary', label: 'الثانوي' },
                { key: 'accent', label: 'الإبراز' },
                { key: 'textPrimary', label: 'النص 1' },
                { key: 'textSecondary', label: 'النص 2' },
                { key: 'warning', label: 'التنبيه' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2 rounded-xl bg-studio-recessed border border-studio-border-subtle p-2 cursor-pointer"
                >
                  <input
                    type="color"
                    value={c[item.key] || '#38BDF8'}
                    onChange={(e) =>
                      updateBrand({
                        colors: { ...(form.brand?.colors || {}), [item.key]: e.target.value },
                      })
                    }
                    className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer shrink-0"
                  />
                  <span className="text-[11px] text-slate-300 truncate">{item.label}</span>
                </label>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
