import React, { useState, useEffect } from 'react';
import { X, Sparkles, Film, Smartphone, Monitor, Layers, Upload, Clock, Volume2, ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { api } from '../api';
import { FORMAT_OPTIONS, MODE_OPTIONS, TONE_OPTIONS, PROMO_PRESETS, BGM_PRESETS, TTS_VOICES, TTS_RATES } from '../constants';
import { Modal, Button } from './ui';

export default function NewProjectModal({ isOpen, onClose, assets, onAssetsUpdated, onCreate }) {
  const [title, setTitle] = useState('');
  const [idea, setIdea] = useState('');
  const [script, setScript] = useState('');
  const [audience, setAudience] = useState('');
  const [tone, setTone] = useState('educational');
  const [promoPreset, setPromoPreset] = useState('general');
  const [bgmPreset, setBgmPreset] = useState('upbeat-promo');
  const [format, setFormat] = useState('reels');
  const [mode, setMode] = useState('full');
  const [targetDuration, setTargetDuration] = useState(45);
  const [approvalMode, setApprovalMode] = useState('manual');
  const [ttsVoice, setTtsVoice] = useState('Sulafat');
  const [ttsRate, setTtsRate] = useState('+0%');
  const [selectedAssets, setSelectedAssets] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [startImmediately, setStartImmediately] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [durationTouched, setDurationTouched] = useState(false);

  const QUICK_TEMPLATES = [
    { label: 'ريلز تعليمي سريع (30ث)', duration: 30, format: 'reels', tone: 'educational', promoPreset: 'general', mode: 'full' },
    { label: 'إطلاق منتج ترويجي (45ث)', duration: 45, format: 'reels', tone: 'energetic', promoPreset: 'product-launch', mode: 'full' },
    { label: 'فيديو يوتيوب شرح (120ث)', duration: 120, format: 'youtube', tone: 'educational', promoPreset: 'app-demo', mode: 'full' },
  ];

  const applyTemplate = (tpl) => {
    setTargetDuration(tpl.duration);
    setDurationTouched(true);
    setFormat(tpl.format);
    setTone(tpl.tone);
    setPromoPreset(tpl.promoPreset);
    setMode(tpl.mode);
  };

  // Tesler's Law: smart default duration when switching format if user hasn't manually set one
  const handleSelectFormat = (fmtId) => {
    setFormat(fmtId);
    if (!durationTouched) {
      setTargetDuration(fmtId === 'youtube' ? 120 : 45);
    }
  };

  const scriptWords = script.trim() ? script.trim().split(/\s+/).length : 0;
  const estimatedScriptSec = scriptWords > 0 ? Math.max(10, Math.round(scriptWords / 2.2)) : 0;

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    api
      .getSettings()
      .then((s) => {
        if (s?.ttsVoice) setTtsVoice(s.ttsVoice);
        if (s?.ttsRate) setTtsRate(s.ttsRate);
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleAsset = (name) => {
    setSelectedAssets((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name]
    );
  };

  const handleUpload = async (e) => {
    const files = e.target.files;
    if (!files?.length) return;
    setUploading(true);
    try {
      const res = await api.uploadAssets(files);
      onAssetsUpdated(res.assets);
      setSelectedAssets((prev) => [...new Set([...prev, ...(res.uploaded || [])])]);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!title.trim() && !idea.trim()) {
      setFormError('يرجى إدخال عنوان الفيديو أو الفكرة على الأقل قبل الإنشاء.');
      return;
    }
    const dur = Number(targetDuration);
    if (!Number.isFinite(dur) || dur < 10 || dur > 600) {
      setFormError('المدة المستهدفة يجب أن تكون بين 10 و 600 ثانية.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreate(
        {
          title: title.trim() || idea.trim().slice(0, 40),
          idea: idea.trim() || title.trim(),
          script: script.trim(),
          audience: audience.trim(),
          tone,
          promoPreset,
          format,
          mode,
          targetDuration: dur,
          approvalMode,
          ttsVoice,
          ttsRate,
          audioSettings: {
            bgmPreset,
            bgmVolume: 0.18,
            customBgmAsset: '',
          },
          selectedAssets,
        },
        startImmediately
      );
      setTitle('');
      setIdea('');
      setScript('');
      onClose();
    } catch (err) {
      setFormError(err.message || 'تعذر إنشاء المشروع. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatIcons = { reels: Smartphone, youtube: Monitor, both: Layers };

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId="new-project-modal-title" size="xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-studio-border bg-studio-recessed/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-400">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="new-project-modal-title" className="text-base font-bold text-studio-primary">إنشاء مشروع فيديو جديد</h2>
              <p className="text-xs text-studio-secondary">اختر قالباً جاهزاً أو أدخل الفكرة وسيتولى فريق الوكلاء التنفيذ</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="iconSm"
            onClick={onClose}
            aria-label="إغلاق"
            title="إغلاق (Esc)"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Quick-Start Templates (Recognition over Recall) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-studio-secondary">قوالب سريعة:</span>
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="px-3 py-1.5 min-h-[32px] rounded-lg bg-studio-recessed hover:bg-studio-s2 border border-studio-border hover:border-cyan-500/40 text-xs text-studio-secondary hover:text-cyan-300 transition"
              >
                {tpl.label}
              </button>
            ))}
          </div>

          {formError && (
            <div role="alert" className="rounded-xl bg-rose-500/10 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="new-proj-title" className="block text-xs font-semibold text-studio-secondary mb-1.5">
                عنوان الفيديو <span className="text-rose-400" aria-hidden="true">*</span>
              </label>
              <input
                id="new-proj-title"
                type="text"
                dir="auto"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: كيف تبني أول AI Agent في 5 دقائق"
                className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2.5 text-sm text-studio-primary placeholder:text-studio-muted focus:border-studio-accent focus:outline-none"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="new-proj-duration" className="text-xs font-semibold text-studio-secondary">
                  <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" /> المدة (ثانية)</span>
                </label>
                <div className="flex items-center gap-1">
                  {[30, 45, 60, 120].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      aria-pressed={Number(targetDuration) === sec}
                      onClick={() => {
                        setTargetDuration(sec);
                        setDurationTouched(true);
                      }}
                      className={`px-1.5 py-0.5 min-h-[24px] rounded text-[10px] font-mono transition ${
                        Number(targetDuration) === sec
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-studio-recessed text-studio-secondary hover:text-studio-primary border border-studio-border'
                      }`}
                    >
                      <bdi dir="ltr">{sec}s</bdi>
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="new-proj-duration"
                type="number"
                dir="ltr"
                min={10}
                max={600}
                value={targetDuration}
                onChange={(e) => {
                  setTargetDuration(e.target.value);
                  setDurationTouched(true);
                }}
                className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2.5 text-sm font-mono text-studio-primary focus:border-studio-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div>
              <label htmlFor="new-proj-idea" className="block text-xs font-semibold text-studio-secondary mb-1.5">فكرة الفيديو والهدف</label>
              <textarea
                id="new-proj-idea"
                rows={2}
                dir="auto"
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                placeholder="اشرح الفكرة باختصار والهدف من الفيديو..."
                className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2.5 text-sm text-studio-primary placeholder:text-studio-muted focus:border-studio-accent focus:outline-none"
              />
            </div>

            <div>
              <div className="block text-xs font-semibold text-studio-secondary mb-1.5">أبعاد الفيديو (Format)</div>
              <div className="grid grid-cols-3 gap-2">
                {FORMAT_OPTIONS.map((item) => {
                  const Icon = formatIcons[item.id];
                  const active = format === item.id;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      aria-pressed={active}
                      onClick={() => handleSelectFormat(item.id)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-xl p-3 border text-xs font-semibold transition ${
                        active
                          ? 'bg-cyan-500/15 border-cyan-500 text-cyan-300'
                          : 'bg-studio-recessed border-studio-border text-studio-secondary hover:border-studio-border-strong'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="new-proj-script" className="text-xs font-semibold text-studio-secondary">
                النص / السيناريو المبدئي <span className="text-[11px] font-normal text-studio-muted">(اختياري — سيولّده وكيل التخطيط إن تركته فارغاً)</span>
              </label>
              {estimatedScriptSec > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTargetDuration(estimatedScriptSec);
                    setDurationTouched(true);
                  }}
                  className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 underline decoration-dotted"
                  title="اضغط لاعتماد المدة المقدّرة تلقائياً"
                >
                  ~{estimatedScriptSec}s مقدّرة ({scriptWords} كلمة) — اعتماد؟
                </button>
              )}
            </div>
            <textarea
              id="new-proj-script"
              rows={3}
              dir="auto"
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder="اكتب كل جملة أو مشهد في سطر منفصل..."
              className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2.5 text-sm text-studio-primary placeholder:text-studio-muted focus:border-studio-accent focus:outline-none"
            />
          </div>

          {/* Hick's Law: Progressive disclosure for secondary configuration */}
          <div className="rounded-xl border border-studio-border bg-studio-recessed/60 overflow-hidden">
            <button
              type="button"
              aria-expanded={showAdvanced}
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-bold text-studio-secondary hover:text-studio-primary hover:bg-studio-s2/70 transition"
            >
              <span className="inline-flex items-center gap-2">
                <Sliders className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                <span>خيارات متقدمة (النبرة، الصوت، الموسيقى، نمط الإنتاج، الخامات)</span>
              </span>
              {showAdvanced ? <ChevronUp className="w-4 h-4 text-studio-secondary" aria-hidden="true" /> : <ChevronDown className="w-4 h-4 text-studio-secondary" aria-hidden="true" />}
            </button>

            {showAdvanced && (
              <div className="p-4 pt-2 space-y-4 border-t border-studio-border">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1.5">نوع المحتوى الترويجي</label>
                    <select
                      value={promoPreset}
                      onChange={(e) => setPromoPreset(e.target.value)}
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-white focus:border-studio-accent focus:outline-none"
                    >
                      {PROMO_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1.5">نبرة وأسلوب الفيديو</label>
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value)}
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-white focus:border-studio-accent focus:outline-none"
                    >
                      {TONE_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1.5">الموسيقى الخلفية (BGM)</label>
                    <select
                      value={bgmPreset}
                      onChange={(e) => setBgmPreset(e.target.value)}
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-white focus:border-studio-accent focus:outline-none"
                    >
                      {BGM_PRESETS.map((b) => (
                        <option key={b.id} value={b.id}>{b.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1.5">الجمهور المستهدف (اختياري)</label>
                    <input
                      type="text"
                      value={audience}
                      onChange={(e) => setAudience(e.target.value)}
                      placeholder="مثال: رواد الأعمال وصناع المحتوى..."
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-white placeholder:text-studio-muted focus:border-studio-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1.5">نمط الإنتاج (Mode)</label>
                    <div className="grid grid-cols-3 gap-2">
                      {MODE_OPTIONS.map((m) => (
                        <button
                          type="button"
                          key={m.id}
                          onClick={() => setMode(m.id)}
                          className={`rounded-xl p-2 border text-right transition ${
                            mode === m.id
                              ? 'bg-cyan-500/15 border-cyan-500 text-cyan-300'
                              : 'bg-studio-recessed border-studio-border text-studio-secondary hover:border-slate-700'
                          }`}
                        >
                          <div className="text-[11px] font-bold">{m.label}</div>
                          <div className="text-[10px] opacity-75 mt-0.5 truncate">{m.sub}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-2">
                      <span className="inline-flex items-center gap-1"><Volume2 className="w-3.5 h-3.5 text-cyan-400" /> المعلق الصوتي وسرعته</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={ttsVoice}
                        onChange={(e) => setTtsVoice(e.target.value)}
                        className="col-span-2 rounded-xl bg-studio-recessed border border-studio-border px-3 py-2 text-xs text-white focus:border-studio-accent focus:outline-none"
                      >
                        {TTS_VOICES.map((v) => (
                          <option key={v.id} value={v.id}>{v.label}</option>
                        ))}
                      </select>
                      <select
                        value={ttsRate}
                        onChange={(e) => setTtsRate(e.target.value)}
                        className="rounded-xl bg-studio-recessed border border-studio-border px-2.5 py-2 text-xs text-white focus:border-studio-accent focus:outline-none"
                      >
                        {TTS_RATES.map((r) => (
                          <option key={r.id} value={r.id}>{r.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-2">أسلوب التحكم في المراحل</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setApprovalMode('manual')}
                        className={`rounded-xl p-2 border text-xs font-semibold text-right transition ${
                          approvalMode === 'manual'
                            ? 'bg-cyan-500/15 border-cyan-500 text-cyan-300'
                            : 'bg-studio-recessed border-studio-border text-studio-secondary hover:border-slate-700'
                        }`}
                      >
                        <div>موافقة بين المراحل</div>
                        <div className="text-[10px] opacity-75 font-normal">مراجعة كل مرحلة</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setApprovalMode('auto')}
                        className={`rounded-xl p-2 border text-xs font-semibold text-right transition ${
                          approvalMode === 'auto'
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                            : 'bg-studio-recessed border-studio-border text-studio-secondary hover:border-slate-700'
                        }`}
                      >
                        <div>تشغيل تلقائي كامل</div>
                        <div className="text-[10px] opacity-75 font-normal">حتى التصدير النهائي</div>
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-semibold text-slate-200">الخامات من مجلد <code className="text-cyan-400">raw/</code></label>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploading ? 'جاري الرفع...' : 'رفع خامات جديدة'}</span>
                      <input type="file" multiple className="hidden" onChange={handleUpload} />
                    </label>
                  </div>
                  {assets.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-studio-border p-3 text-xs text-studio-secondary text-center">
                      لا توجد ملفات في <code className="text-slate-300">raw/</code> حالياً — يمكنك المتابعة بإنشاء مشاهد موشن جرافيك برمجية بالكامل أو رفع ملفاتك هنا.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {assets.map((asset) => {
                        const active = selectedAssets.includes(asset.name);
                        return (
                          <button
                            type="button"
                            key={asset.name}
                            onClick={() => toggleAsset(asset.name)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition ${
                              active
                                ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200'
                                : 'bg-studio-recessed border-studio-border text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <Film className="w-3.5 h-3.5" />
                            <span>{asset.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-studio-border bg-studio-recessed/80 shrink-0">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={startImmediately}
                onChange={(e) => setStartImmediately(e.target.checked)}
                className="rounded border-slate-700 bg-studio-recessed text-cyan-500"
              />
              <span>بدء تشغيل وكلاء الإنتاج فور إنشاء المشروع</span>
            </label>

            <div className="flex items-center gap-2.5">
              <Button variant="ghost" onClick={onClose}>
                إلغاء
              </Button>
              <Button type="submit" variant="primary" loading={submitting}>
                {submitting ? 'جاري الإنشاء...' : startImmediately ? 'إنشاء وبدء الإنتاج' : 'إنشاء المشروع'}
              </Button>
            </div>
          </div>
        </form>
    </Modal>
  );
}
