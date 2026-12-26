import React from 'react';
import {
  Play,
  Loader2,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  Palette,
  FileText,
  Rocket,
  X,
  Check,
  AlertTriangle,
} from 'lucide-react';

/**
 * Reusable empty state for any pipeline stage with clear mental model,
 * prerequisite check, and an inline primary CTA (User Flow + Affordance).
 */
export function StageEmptyState({
  icon: Icon = Sparkles,
  title,
  description,
  actionLabel = 'تشغيل هذه المرحلة الآن',
  onRun,
  disabled = false,
  disabledReason = '',
  prerequisiteHint = null,
  onGoToPrerequisite = null,
  prerequisiteLabel = 'الانتقال للمرحلة السابقة',
}) {
  return (
    <div className="rounded-2xl border border-dashed border-studio-border bg-studio-s1/80 p-8 sm:p-10 text-center flex flex-col items-center justify-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-cyan-500/12 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
        <Icon className="w-6 h-6" />
      </div>

      <div className="max-w-md space-y-1.5">
        <h3 className="text-sm font-bold text-studio-primary">{title}</h3>
        <p className="text-xs text-studio-secondary leading-relaxed">{description}</p>
      </div>

      {prerequisiteHint && (
        <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500/12 border border-amber-400/40 text-[11px] text-amber-100">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>{prerequisiteHint}</span>
          {onGoToPrerequisite && (
            <button
              type="button"
              onClick={onGoToPrerequisite}
              className="underline decoration-dotted font-bold text-amber-200 hover:text-white"
            >
              {prerequisiteLabel}
            </button>
          )}
        </div>
      )}

      {onRun && (
        <button
          type="button"
          onClick={onRun}
          disabled={disabled}
          title={disabled ? disabledReason || 'جاري تنفيذ عملية أخرى حالياً' : actionLabel}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent text-xs font-bold transition shadow-lg shadow-cyan-500/15 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Play className="w-3.5 h-3.5" />
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}

/**
 * Live feedback banner shown inside a stage while its agent is actively running.
 */
export function StageRunningBanner({ stageLabel, agentLabel, latestLog }) {
  return (
    <div className="rounded-2xl bg-sky-500/10 border border-sky-400/45 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-sky-500/20 flex items-center justify-center text-sky-300 shrink-0">
          <Loader2 className="w-4 h-4 animate-spin" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-bold text-sky-100">
            يعمل الآن: {agentLabel} ({stageLabel})
          </div>
          <div className="text-[11px] text-studio-secondary font-mono truncate mt-0.5">
            {latestLog ? latestLog.message : 'جاري معالجة المرحلة وتحديث المخرجات تلقائياً...'}
          </div>
        </div>
      </div>
      <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-200 border border-sky-400/40 animate-pulse shrink-0">
        LIVE
      </span>
    </div>
  );
}

/**
 * User-flow footer bar shown when a stage is completed to guide the user smoothly to the next stage.
 */
export function StageNextStepBar({
  nextStageLabel,
  isWaitingApproval = false,
  onNext,
  onApproveNext,
  busy = false,
}) {
  if (!nextStageLabel) return null;

  return (
    <div className="rounded-2xl studio-elev-2 border border-teal-400/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 text-xs text-studio-secondary">
        <CheckCircle2 className="w-4 h-4 text-teal-300 shrink-0" />
        <span>
          اكتملت هذه المرحلة. الخطوة التالية في خط الإنتاج:{' '}
          <strong className="text-studio-primary">{nextStageLabel}</strong>
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isWaitingApproval && onApproveNext ? (
          <button
            type="button"
            onClick={onApproveNext}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-studio-on-accent text-xs font-bold transition disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>اعتماد والانتقال إلى {nextStageLabel}</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        ) : onNext ? (
          <button
            type="button"
            onClick={onNext}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/45 text-teal-200 text-xs font-bold transition"
          >
            <span>الانتقال إلى {nextStageLabel}</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Initial loading skeleton so the empty-project welcome screen never flashes before data arrives.
 */
export function StudioSkeletonLoader() {
  return (
    <div className="flex-1 flex flex-col p-6 space-y-5 animate-pulse">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-studio-border-subtle">
        <div className="space-y-2">
          <div className="h-5 w-56 rounded-lg bg-studio-s2" />
          <div className="h-3 w-80 rounded-lg bg-studio-s1" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-24 rounded-xl bg-studio-s2" />
          <div className="h-9 w-36 rounded-xl bg-studio-s2" />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-16 rounded-xl bg-studio-s1 border border-studio-border-subtle" />
        ))}
      </div>

      <div className="h-14 rounded-2xl bg-studio-s1 border border-studio-border-subtle" />
      <div className="flex-1 min-h-[260px] rounded-2xl bg-studio-s1 border border-studio-border-subtle" />
    </div>
  );
}

/**
 * Lightweight, state-aware Onboarding Checklist that guides new users through the studio workflow.
 */
export function OnboardingChecklist({
  hasProject,
  hasBrandConfigured,
  hasPlanningDone,
  hasExportDone,
  onNewProject,
  onOpenBrand,
  onRunPlanning,
  onGoToExport,
  onDismiss,
}) {
  const steps = [
    {
      id: 'project',
      done: hasProject,
      label: 'إنشاء مشروع فيديو',
      icon: Sparkles,
      actionLabel: 'مشروع جديد',
      onAction: onNewProject,
    },
    {
      id: 'brand',
      done: hasBrandConfigured,
      label: 'ضبط هوية البراند',
      icon: Palette,
      actionLabel: 'إعداد الهوية',
      onAction: onOpenBrand,
    },
    {
      id: 'planning',
      done: hasPlanningDone,
      label: 'توليد السيناريو والمشاهد',
      icon: FileText,
      actionLabel: 'تشغيل التخطيط',
      onAction: onRunPlanning,
    },
    {
      id: 'export',
      done: hasExportDone,
      label: 'إخراج الفيديو النهائي',
      icon: Rocket,
      actionLabel: 'مركز التصدير',
      onAction: onGoToExport,
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const pct = Math.round((doneCount / steps.length) * 100);

  return (
    <div className="rounded-2xl studio-elev-2 border border-cyan-400/35 p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 text-[10px] font-bold">
            دليل البدء السريع
          </span>
          <span className="text-xs font-bold text-studio-primary">
            خطوات إنتاج أول فيديو ({doneCount}/{steps.length})
          </span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex items-center gap-1 text-[11px] text-studio-muted hover:text-studio-primary px-2 py-1 rounded-lg hover:bg-studio-s3 transition"
          title="إخفاء دليل البدء (يمكنك إعادته من نافذة المساعدة ?)"
        >
          <span>إخفاء</span>
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="h-1.5 w-full rounded-full bg-studio-recessed overflow-hidden">
        <div className="h-full bg-studio-accent transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
        {steps.map((st, idx) => {
          const Icon = st.icon;
          return (
            <div
              key={st.id}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition ${
                st.done
                  ? 'bg-teal-500/12 border-teal-400/35 text-teal-100'
                  : 'bg-studio-recessed border-studio-border-subtle text-studio-secondary'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    st.done ? 'bg-teal-400 text-studio-on-accent' : 'bg-studio-s2 text-studio-muted'
                  }`}
                >
                  {st.done ? <Check className="w-3 h-3" /> : idx + 1}
                </span>
                <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />
                <span className="truncate font-semibold">{st.label}</span>
              </div>
              {!st.done && st.onAction && (
                <button
                  type="button"
                  onClick={st.onAction}
                  className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-cyan-200 text-[10px] font-bold shrink-0 transition"
                >
                  {st.actionLabel}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
