import React, { useState, useEffect } from 'react';
import { X, Sparkles, Film, Smartphone, Monitor, Layers, Upload, Clock, Volume2 } from 'lucide-react';
import { api } from '../api';
import { FORMAT_OPTIONS, MODE_OPTIONS, TONE_OPTIONS, PROMO_PRESETS, BGM_PRESETS, TTS_VOICES, TTS_RATES } from '../constants';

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
  const [ttsRate, setTtsRate] = useState('+5%');
  const [selectedAssets, setSelectedAssets] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [startImmediately, setStartImmediately] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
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
    if (!title.trim() && !idea.trim()) return;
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
          targetDuration: Number(targetDuration) || 45,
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
    } finally {
      setSubmitting(false);
    }
  };

  const formatIcons = { reels: Smartphone, youtube: Monitor, both: Layers };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-[#0E121B] border border-[#222B3D] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#222B3D] bg-[#080A0F]/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">إنشاء مشروع فيديو جديد</h2>
              <p className="text-xs text-slate-400">أدخل الفكرة والمحتوى والإعدادات وسيتولى فريق الوكلاء التنفيذ</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-200 mb-1.5">عنوان الفيديو *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: كيف تبني أول AI Agent في 5 دقائق"
                className="w-full rounded-xl bg-[#080A0F] border border-[#222B3D] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-cyan-400" /> المدة (ثانية)</span>
              </label>
              <input
                type="number"
                min={10}
                max={600}
                value={targetDuration}
                onChange={(e) => setTargetDuration(e.target.value)}
                className="w-full rounded-xl bg-[#080A0F] border border-[#222B3D] px-3.5 py-2.5 text-sm font-mono text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-1.5">فكرة الفيديو والجمهور المستهدف</label>
            <textarea
              rows={2}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="اشرح الفكرة باختصار، الهدف من الفيديو، والأسلوب المطلوب (سريع، تعليمي، تشويقي...)"
              className="w-full rounded-xl bg-[#080A0F] border border-[#222B3D] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1.5">نوع المحتوى الترويجي</label>
              <select
                value={promoPreset}
                onChange={(e) => setPromoPreset(e.target.value)}
                className="w-full rounded-xl bg-[#080A0F] border border-[#222B3D] px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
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
                className="w-full rounded-xl bg-[#080A0F] border border-[#222B3D] px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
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
                className="w-full rounded-xl bg-[#080A0F] border border-[#222B3D] px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              >
                {BGM_PRESETS.map((b) => (
                  <option key={b.id} value={b.id}>{b.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-1.5">الجمهور المستهدف (اختياري)</label>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="مثال: رواد الأعمال وصناع المحتوى..."
              className="w-full rounded-xl bg-[#080A0F] border border-[#222B3D] px-3.5 py-2 text-xs text-white placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-1.5">
              النص / السيناريو المبدئي <span className="text-[11px] font-normal text-slate-400">(اختياري — سيولّده وكيل التخطيط إن تركته فارغاً)</span>
            </label>
            <textarea
              rows={3}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder="اكتب كل جملة أو مشهد في سطر منفصل..."
              className="w-full rounded-xl bg-[#080A0F] border border-[#222B3D] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-2">أبعاد الفيديو (Format)</label>
              <div className="grid grid-cols-3 gap-2">
                {FORMAT_OPTIONS.map((item) => {
                  const Icon = formatIcons[item.id];
                  const active = format === item.id;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => setFormat(item.id)}
                      className={`flex flex-col items-center gap-1 rounded-xl p-2.5 border text-xs font-semibold transition ${
                        active
                          ? 'bg-cyan-500/15 border-cyan-500 text-cyan-300'
                          : 'bg-[#080A0F] border-[#222B3D] text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-2">نمط الإنتاج (Mode)</label>
              <div className="grid grid-cols-3 gap-2">
                {MODE_OPTIONS.map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className={`rounded-xl p-2.5 border text-right transition ${
                      mode === m.id
                        ? 'bg-cyan-500/15 border-cyan-500 text-cyan-300'
                        : 'bg-[#080A0F] border-[#222B3D] text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{m.label}</div>
                    <div className="text-[10px] opacity-75 mt-0.5">{m.sub}</div>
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
                  className="col-span-2 rounded-xl bg-[#080A0F] border border-[#222B3D] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                >
                  {TTS_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>{v.label}</option>
                  ))}
                </select>
                <select
                  value={ttsRate}
                  onChange={(e) => setTtsRate(e.target.value)}
                  className="rounded-xl bg-[#080A0F] border border-[#222B3D] px-2.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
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
                      : 'bg-[#080A0F] border-[#222B3D] text-slate-400 hover:border-slate-700'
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
                      : 'bg-[#080A0F] border-[#222B3D] text-slate-400 hover:border-slate-700'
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
              <div className="rounded-xl border border-dashed border-[#222B3D] p-3 text-xs text-slate-400 text-center">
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
                          : 'bg-[#080A0F] border-[#222B3D] text-slate-300 hover:border-slate-700'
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

          <div className="flex items-center justify-between pt-3 border-t border-[#222B3D]">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={startImmediately}
                onChange={(e) => setStartImmediately(e.target.checked)}
                className="rounded border-slate-700 bg-[#080A0F] text-cyan-500"
              />
              <span>بدء تشغيل وكلاء الإنتاج فور إنشاء المشروع</span>
            </label>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:bg-slate-800"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition disabled:opacity-50"
              >
                {submitting ? 'جاري الإنشاء...' : 'إنشاء المشروع'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
