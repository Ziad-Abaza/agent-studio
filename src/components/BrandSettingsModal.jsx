import React, { useState, useEffect } from 'react';
import { X, Palette, Cpu, Save, Volume2, Type, Image as ImageIcon, Upload, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '../api';
import { ARABIC_FONTS, LATIN_FONTS, LOGO_POSITIONS, TTS_PROVIDERS, TTS_VOICES, TTS_RATES } from '../constants';
import { Modal, Tabs, Button } from './ui';

export default function BrandSettingsModal({ isOpen, onClose, initialTab = 'brand', onSaved }) {
  const [tab, setTab] = useState(initialTab);
  const [brand, setBrand] = useState(null);
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const handleUploadLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const res = await api.uploadAssets([file]);
      const uploadedName = res.uploaded?.[0];
      if (uploadedName) {
        setBrand((prev) => ({ ...prev, logoPath: `raw/${uploadedName}` }));
      }
    } finally {
      setUploadingLogo(false);
    }
  };

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    setSaveError('');
    api.getBrand().then(setBrand);
    api.getSettings().then(setSettings);
  }, [isOpen]);

  if (!isOpen || !brand || !settings) return null;

  const handleSave = async () => {
    setSaving(true);
    setSaveError('');
    try {
      const savedBrand = await api.saveBrand(brand);
      const payload = {
        provider: settings.provider,
        model: settings.model,
        ttsProvider: settings.ttsProvider || 'gemini',
        ttsVoice: settings.ttsVoice,
        ttsRate: settings.ttsRate,
        ttsStyle: settings.ttsStyle || 'warm, casual, conversational',
      };
      if (settings.clearApiKey) {
        payload.clearApiKey = true;
      } else if (settings.apiKey && !settings.apiKey.startsWith('••••')) {
        payload.apiKey = settings.apiKey;
      }
      const savedSettings = await api.saveSettings(payload);
      onSaved?.({ brand: savedBrand, settings: savedSettings });
      onClose();
    } catch (err) {
      setSaveError(err.message || 'تعذر حفظ الإعدادات. يرجى التحقق والمحاولة مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  const c = brand.colors || {};

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId="brand-settings-title" size="xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-studio-border bg-studio-recessed/60">
          <h2 id="brand-settings-title" className="sr-only">إعدادات البراند ومحرك الوكلاء</h2>
          <Tabs
            idPrefix="settings"
            ariaLabel="أقسام الإعدادات"
            activeId={tab}
            onChange={setTab}
            tabs={[
              { id: 'brand', label: 'هوية البراند (brand.md)', icon: Palette },
              { id: 'ai', label: 'محرك الوكلاء والصوت (AI & TTS)', icon: Cpu },
            ]}
          />
          <Button variant="ghost" size="iconSm" onClick={onClose} aria-label="إغلاق" title="إغلاق (Esc)">
            <X className="w-5 h-5" aria-hidden="true" />
          </Button>
        </div>

        <div
          id={`settings-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`settings-tab-${tab}`}
          className="p-6 overflow-y-auto space-y-5"
        >
          {tab === 'brand' ? (
            <>
              {/* Live Brand Preview */}
              <div
                className="rounded-2xl p-5 border border-studio-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{ background: `linear-gradient(135deg, ${c.primary || '#0F172A'}, ${c.secondary || '#1E293B'})` }}
              >
                <div className="space-y-1.5">
                  <span
                    className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                    style={{ backgroundColor: c.accent || '#38BDF8', color: c.primary || '#0F172A' }}
                  >
                    {brand.channelName || 'Agent Studio'}
                  </span>
                  <h4
                    className="text-lg font-black"
                    style={{ color: c.textPrimary || '#F8FAFC', fontFamily: brand.fonts?.arabic || 'Cairo' }}
                  >
                    معاينة حية لهوية الفيديوهات والأغلفة
                  </h4>
                  <p className="text-xs" style={{ color: c.textSecondary || '#94A3B8' }}>
                    {brand.cta || 'تابعنا للمزيد من المحتوى'}
                  </p>
                </div>
                <div className="text-[11px] font-mono px-3 py-2 rounded-xl bg-black/30 text-studio-secondary shrink-0">
                  <div><bdi dir="ltr">{brand.fonts?.arabic || 'Cairo'} / {brand.fonts?.latin || 'Inter'}</bdi></div>
                  <div className="opacity-75">{brand.logoPosition || 'الركن العلوي الأيمن'}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="brand-channel-name" className="block text-xs font-semibold text-studio-secondary mb-1.5">اسم القناة / البراند</label>
                  <input
                    id="brand-channel-name"
                    type="text"
                    dir="auto"
                    value={brand.channelName}
                    onChange={(e) => setBrand({ ...brand, channelName: e.target.value })}
                    className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-sm text-studio-primary focus:border-studio-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="brand-cta" className="block text-xs font-semibold text-studio-secondary mb-1.5">السطر الختامي (CTA)</label>
                  <input
                    id="brand-cta"
                    type="text"
                    dir="auto"
                    value={brand.cta}
                    onChange={(e) => setBrand({ ...brand, cta: e.target.value })}
                    className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-sm text-studio-primary focus:border-studio-accent focus:outline-none"
                  />
                </div>
              </div>

              {/* Logo & Position */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="brand-logo-path" className="block text-xs font-semibold text-studio-secondary mb-1.5">
                    <span className="inline-flex items-center gap-1"><ImageIcon className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" /> مسار اللوجو</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="brand-logo-path"
                      type="text"
                      dir="ltr"
                      value={brand.logoPath || 'raw/logo.png'}
                      onChange={(e) => setBrand({ ...brand, logoPath: e.target.value })}
                      className="flex-1 rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs font-mono text-studio-primary focus:border-studio-accent focus:outline-none"
                    />
                    <label className="inline-flex items-center gap-1 px-3 py-2 min-h-[36px] rounded-xl bg-studio-s3 hover:bg-studio-s4 border border-studio-border text-xs font-semibold text-cyan-300 cursor-pointer shrink-0 transition">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{uploadingLogo ? '...' : 'رفع'}</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleUploadLogo} />
                    </label>
                  </div>
                </div>
                <div>
                  <label htmlFor="brand-logo-pos" className="block text-xs font-semibold text-studio-secondary mb-1.5">موقع اللوجو الثابت</label>
                  <select
                    id="brand-logo-pos"
                    value={brand.logoPosition || LOGO_POSITIONS[0]}
                    onChange={(e) => setBrand({ ...brand, logoPosition: e.target.value })}
                    className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-studio-primary focus:border-studio-accent focus:outline-none"
                  >
                    {LOGO_POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>{pos}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Typography */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="brand-font-ar" className="block text-xs font-semibold text-studio-secondary mb-1.5">
                    <span className="inline-flex items-center gap-1"><Type className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" /> الخط العربي الأساسي</span>
                  </label>
                  <select
                    id="brand-font-ar"
                    value={brand.fonts?.arabic || 'Cairo'}
                    onChange={(e) => setBrand({ ...brand, fonts: { ...brand.fonts, arabic: e.target.value } })}
                    className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-studio-primary focus:border-studio-accent focus:outline-none"
                  >
                    {ARABIC_FONTS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="brand-font-en" className="block text-xs font-semibold text-studio-secondary mb-1.5">الخط الإنجليزي والأرقام</label>
                  <select
                    id="brand-font-en"
                    value={brand.fonts?.latin || 'Inter'}
                    onChange={(e) => setBrand({ ...brand, fonts: { ...brand.fonts, latin: e.target.value } })}
                    className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs font-mono text-studio-primary focus:border-studio-accent focus:outline-none"
                  >
                    {LATIN_FONTS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Colors */}
              <div>
                <div className="block text-xs font-semibold text-studio-secondary mb-2">ألوان الهوية البصرية</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'primary', label: 'الأساسي (Primary)' },
                    { key: 'secondary', label: 'الثانوي (Secondary)' },
                    { key: 'accent', label: 'التمييز (Accent)' },
                    { key: 'textPrimary', label: 'النص الأساسي' },
                    { key: 'textSecondary', label: 'النص الثانوي' },
                    { key: 'warning', label: 'التنبيه' },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center gap-2.5 rounded-xl bg-studio-recessed border border-studio-border p-2.5"
                    >
                      <input
                        type="color"
                        aria-label={`لون ${item.label}`}
                        value={c[item.key] || '#38BDF8'}
                        onChange={(e) =>
                          setBrand({
                            ...brand,
                            colors: { ...c, [item.key]: e.target.value },
                          })
                        }
                        className="w-8 h-8 rounded cursor-pointer bg-transparent border-0 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-studio-primary truncate">{item.label}</div>
                        <input
                          type="text"
                          dir="ltr"
                          aria-label={`كود اللون ${item.label}`}
                          value={c[item.key] || ''}
                          onChange={(e) =>
                            setBrand({
                              ...brand,
                              colors: { ...c, [item.key]: e.target.value },
                            })
                          }
                          className="w-full bg-transparent text-[11px] font-mono text-studio-secondary focus:text-studio-primary focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-5">
              <div>
                <div className="block text-xs font-semibold text-studio-secondary mb-2">مزود وكلاء التخطيط (Agent Provider)</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'local', title: 'محرك الاستوديو المحلي', desc: 'يعمل فوراً بدون مفتاح API' },
                    { id: 'gemini', title: 'Google Gemini', desc: 'تخطيط وسيناريو متقدم' },
                    { id: 'openai', title: 'OpenAI GPT', desc: 'تخطيط وسيناريو متقدم' },
                  ].map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      aria-pressed={settings.provider === p.id}
                      onClick={() => setSettings({ ...settings, provider: p.id })}
                      className={`p-3.5 rounded-xl border text-start transition ${
                        settings.provider === p.id
                          ? 'bg-cyan-500/15 border-cyan-500 text-cyan-200'
                          : 'bg-studio-recessed border-studio-border text-studio-secondary hover:border-studio-border-strong'
                      }`}
                    >
                      <div className="text-xs font-bold">{p.title}</div>
                      <div className="text-[11px] opacity-75 mt-0.5">{p.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {settings.provider !== 'local' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="settings-api-key" className="block text-xs font-semibold text-studio-secondary">مفتاح API Key</label>
                      {settings.hasApiKey && !settings.clearApiKey && (
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                            <span>مشفر ومحفوظ (<bdi dir="ltr">{settings.apiKeyMasked}</bdi>)</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSettings({
                                ...settings,
                                apiKey: '',
                                apiKeyMasked: '',
                                hasApiKey: false,
                                clearApiKey: true,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[10px] text-rose-400 hover:text-rose-300"
                            title="حذف المفتاح المحفوظ"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            <span>حذف</span>
                          </button>
                        </div>
                      )}
                    </div>
                    <input
                      id="settings-api-key"
                      type="password"
                      dir="ltr"
                      autoComplete="off"
                      value={settings.apiKey || ''}
                      onChange={(e) => setSettings({ ...settings, apiKey: e.target.value, clearApiKey: false })}
                      placeholder={
                        settings.apiKeyMasked && !settings.clearApiKey
                          ? `محفوظ (${settings.apiKeyMasked}) — اتركه فارغاً للإبقاء عليه`
                          : 'أدخل مفتاح الـ API...'
                      }
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-studio-primary font-mono focus:border-studio-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-model" className="block text-xs font-semibold text-studio-secondary mb-1.5">اسم النموذج (Model)</label>
                    <input
                      id="settings-model"
                      type="text"
                      dir="ltr"
                      value={settings.model || ''}
                      onChange={(e) => setSettings({ ...settings, model: e.target.value })}
                      placeholder={settings.provider === 'gemini' ? 'gemini-3-flash-preview' : 'gpt-4o-mini'}
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-studio-primary font-mono focus:border-studio-accent focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-studio-border space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-cyan-400">
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>الإعدادات الافتراضية للتعليق الصوتي (Gemini TTS / Edge TTS)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="settings-tts-provider" className="block text-xs font-semibold text-studio-secondary mb-1.5">محرك الصوت (TTS Provider)</label>
                    <select
                      id="settings-tts-provider"
                      value={settings.ttsProvider || 'gemini'}
                      onChange={(e) => setSettings({ ...settings, ttsProvider: e.target.value })}
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-studio-primary focus:border-studio-accent focus:outline-none"
                    >
                      {TTS_PROVIDERS.map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="settings-tts-style" className="block text-xs font-semibold text-studio-secondary mb-1.5">أسلوب الإلقاء (Gemini TTS Style)</label>
                    <input
                      id="settings-tts-style"
                      type="text"
                      dir="ltr"
                      value={settings.ttsStyle || 'warm, casual, conversational'}
                      onChange={(e) => setSettings({ ...settings, ttsStyle: e.target.value })}
                      placeholder="warm, casual, conversational"
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-studio-primary font-mono focus:border-studio-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-tts-voice" className="block text-xs font-semibold text-studio-secondary mb-1.5">المعلق الصوتي الافتراضي</label>
                    <select
                      id="settings-tts-voice"
                      value={settings.ttsVoice || 'Sulafat'}
                      onChange={(e) => setSettings({ ...settings, ttsVoice: e.target.value })}
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-studio-primary focus:border-studio-accent focus:outline-none"
                    >
                      {TTS_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>{v.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="settings-tts-rate" className="block text-xs font-semibold text-studio-secondary mb-1.5">سرعة الإلقاء (Edge TTS فقط)</label>
                    <select
                      id="settings-tts-rate"
                      value={settings.ttsRate || '+0%'}
                      onChange={(e) => setSettings({ ...settings, ttsRate: e.target.value })}
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border px-3.5 py-2 text-xs text-studio-primary focus:border-studio-accent focus:outline-none"
                    >
                      {TTS_RATES.map((r) => (
                        <option key={r.id} value={r.id}>{r.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2.5 px-6 py-4 border-t border-studio-border bg-studio-recessed/60">
          {saveError ? (
            <span role="alert" className="text-xs text-rose-400 truncate">{saveError}</span>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2.5 shrink-0">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button variant="primary" icon={Save} loading={saving} onClick={handleSave}>
              {saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
            </Button>
          </div>
        </div>
    </Modal>
  );
}
