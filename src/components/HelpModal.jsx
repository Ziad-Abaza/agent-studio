import React, { useState } from 'react';
import {
  X,
  HelpCircle,
  Keyboard,
  Layers,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { Modal, Tabs, Button } from './ui';

const SHORTCUTS = [
  { keys: 'Ctrl + K', desc: 'فتح لوحة الأوامر السريعة والبحث الشامل' },
  { keys: 'Ctrl + Z', desc: 'تراجع عن آخر تعديل في المشروع (Undo)' },
  { keys: 'Ctrl + Y / Ctrl + Shift + Z', desc: 'إعادة التعديل المتراجع عنه (Redo)' },
  { keys: '1 - 6', desc: 'التبديل السريع بين مراحل الإنتاج الست' },
  { keys: 'Alt + N', desc: 'إنشاء مشروع فيديو جديد' },
  { keys: '/', desc: 'التركيز على مربع البحث في المشاريع' },
  { keys: 'Ctrl + B', desc: 'إظهار أو إخفاء القائمة الجانبية للمشاريع' },
  { keys: 'Ctrl + J', desc: 'فتح أو إغلاق سجل الوكلاء والتنبيهات' },
  { keys: '?', desc: 'فتح نافذة المساعدة والاختصارات' },
  { keys: 'Esc', desc: 'إغلاق النوافذ المنبثقة أو إلغاء التعديل السريع' },
];

const STAGE_GUIDE = [
  {
    num: 1,
    title: 'التخطيط والسيناريو',
    desc: 'يحلل الفكرة والجمهور ويبني جدول المشاهد مع النص المنطوق والنص الظاهر على الشاشة.',
    tip: 'يمكنك تعديل نصوص المشاهد وأوقاتها يدوياً ثم الحفظ قبل الانتقال للمرحلة التالية.',
  },
  {
    num: 2,
    title: 'المخرج والأصول',
    desc: 'يربط كل مشهد بالخامات المناسبة من مكتبة الخامات أو يحدد القوالب المصممة المطلوبة.',
    tip: 'إذا ظهرت ملفات مطلوبة غير متوفرة، ارفعها من تبويب "مكتبة الخامات" ثم أعد تشغيل المرحلة.',
  },
  {
    num: 3,
    title: 'الموشن جرافيك',
    desc: 'يولّد مشاهد الموشن البرمجية (Remotion) مع إمكانية تعديل النمط والألوان والكود.',
    tip: 'اختر سمة الحركة (تايبوجرافي، مينيمال، جريء) بما يناسب هوية البراند.',
  },
  {
    num: 4,
    title: 'المونتاج والترجمة',
    desc: 'ينتج التعليق الصوتي، يدمج الموسيقى الخلفية، ويولّد ملف الترجمة المتزامن (SRT).',
    tip: 'راجع توقيتات الترجمة في المحرر البصري لتعديل أي عبارة بسرعة.',
  },
  {
    num: 5,
    title: 'الأغلفة والهوية',
    desc: 'يصمم خيارات أغلفة متوافقة مع هوية البراند لتختار الأنسب للنشر.',
    tip: 'اضغط على الغلاف المفضل لاعتماده قبل التصدير النهائي.',
  },
  {
    num: 6,
    title: 'التصدير النهائي',
    desc: 'يدمج الصوت والصورة والترجمة واللوجو لإخراج ملفات Reels و YouTube الجاهزة.',
    tip: 'تأكد من ظهور علامة "معالج الفيديو جاهز" في الشريط الجانبي لضمان نجاح التصدير.',
  },
];

export default function HelpModal({ isOpen, onClose, onResetOnboarding }) {
  const [tab, setTab] = useState('guide');

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId="help-modal-title" size="lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-studio-border bg-studio-s1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300">
              <HelpCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="help-modal-title" className="text-base font-bold text-studio-primary">دليل الاستوديو والاختصارات</h2>
              <p className="text-xs text-studio-muted">مرجع سريع لمراحل الإنتاج، اختصارات لوحة المفاتيح، وحل المشكلات</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="iconSm"
            onClick={onClose}
            title="إغلاق (Esc)"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="px-6 pt-3 border-b border-studio-border bg-studio-s1/60">
          <Tabs
            idPrefix="help"
            variant="underline"
            ariaLabel="أقسام دليل الاستخدام"
            activeId={tab}
            onChange={setTab}
            tabs={[
              { id: 'guide', label: 'مراحل الإنتاج (6)', icon: Layers },
              { id: 'shortcuts', label: 'اختصارات لوحة المفاتيح', icon: Keyboard },
              { id: 'troubleshoot', label: 'حل المشكلات الشائعة', icon: AlertTriangle },
            ]}
          />
        </div>

        <div
          id={`help-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`help-tab-${tab}`}
          className="p-6 overflow-y-auto space-y-3"
        >
          {tab === 'guide' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {STAGE_GUIDE.map((s) => (
                <div
                  key={s.num}
                  className="rounded-xl bg-studio-recessed border border-studio-border p-3.5 space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-cyan-500/20 text-cyan-300 text-[11px] font-bold flex items-center justify-center">
                      {s.num}
                    </span>
                    <h4 className="text-xs font-bold text-studio-primary">{s.title}</h4>
                  </div>
                  <p className="text-[11px] text-studio-secondary leading-relaxed">{s.desc}</p>
                  <p className="text-[10px] text-cyan-300 leading-relaxed">💡 {s.tip}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'shortcuts' && (
            <div className="divide-y divide-studio-border-subtle rounded-xl border border-studio-border bg-studio-recessed overflow-hidden">
              {SHORTCUTS.map((sc) => (
                <div key={sc.keys} className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs">
                  <span className="text-studio-primary">{sc.desc}</span>
                  <kbd
                    dir="ltr"
                    className="px-2 py-1 rounded-lg bg-studio-s2 border border-studio-border font-mono text-[11px] text-cyan-300 shrink-0"
                  >
                    {sc.keys}
                  </kbd>
                </div>
              ))}
            </div>
          )}

          {tab === 'troubleshoot' && (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl bg-studio-recessed border border-studio-border p-4 space-y-1.5">
                <div className="font-bold text-studio-primary flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-300" />
                  <span>فشل تشغيل الوكلاء أو أخطاء API</span>
                </div>
                <p className="text-studio-secondary leading-relaxed">
                  تأكد من ضبط مفتاح API والنموذج الصحيح من قائمة <strong>محرك الوكلاء والصوت</strong> في الشريط الجانبي.
                </p>
              </div>
              <div className="rounded-xl bg-studio-recessed border border-studio-border p-4 space-y-1.5">
                <div className="font-bold text-studio-primary flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-300" />
                  <span>حالة معالج الفيديو (FFmpeg) غير متاح</span>
                </div>
                <p className="text-studio-secondary leading-relaxed">
                  يعتمد التصدير النهائي ودمج الصوت على أداة FFmpeg. تأكد من تثبيتها وإضافتها إلى مسار النظام (PATH) ثم أعد تشغيل الخادم.
                </p>
              </div>
              <div className="rounded-xl bg-studio-recessed border border-studio-border p-4 space-y-1.5">
                <div className="font-bold text-studio-primary flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-sky-300" />
                  <span>التراجع عن تعديل غير مقصود</span>
                </div>
                <p className="text-studio-secondary leading-relaxed">
                  يمكنك استخدام أزرار <strong>تراجع / إعادة</strong> في الشريط العلوي أو الضغط على <code className="text-cyan-300">Ctrl+Z</code> لاستعادة الحالة السابقة.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-3 border-t border-studio-border bg-studio-s1 flex items-center justify-between gap-3">
          {onResetOnboarding ? (
            <button
              type="button"
              onClick={() => {
                onResetOnboarding();
                onClose();
              }}
              className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline decoration-dotted transition"
            >
              إعادة إظهار دليل البدء السريع
            </button>
          ) : (
            <span />
          )}
          <Button variant="primary" onClick={onClose}>
            فهمت، إغلاق
          </Button>
        </div>
    </Modal>
  );
}
