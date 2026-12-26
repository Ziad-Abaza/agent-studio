import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Save,
  ExternalLink,
  Download,
  Film,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Clock,
  Volume2,
  VolumeX,
  Music,
  Image as ImageIcon,
  FileCode2,
  ListChecks,
  RefreshCw,
  CheckCircle2,
  Copy,
  Shield,
  Sliders,
  Code2,
  Wand2,
  Sparkles,
  FileText,
  GripVertical,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Captions,
  Rocket,
} from 'lucide-react';
import { api } from '../api';
import { StageEmptyState, StageRunningBanner, StageNextStepBar } from './StageStateBlocks';
import {
  FORMAT_OPTIONS,
  FPS_OPTIONS,
  MOTION_THEMES,
  TTS_VOICES,
  TTS_RATES,
  BGM_PRESETS,
  VISUAL_TYPES,
  formatTimecode,
} from '../constants';

// --- SRT helpers for Visual Cue <-> Raw SRT sync ---
function parseSrtToCues(srt = '') {
  const blocks = srt.trim().split(/\n\s*\n/).filter(Boolean);
  return blocks
    .map((block, idx) => {
      const lines = block.split('\n').map((l) => l.trim());
      if (lines.length < 2) return null;
      const timeLineIdx = lines[0].includes('-->') ? 0 : 1;
      const timeLine = lines[timeLineIdx] || '';
      const [start, end] = timeLine.split('-->').map((s) => s.trim());
      const text = lines.slice(timeLineIdx + 1).join(' ');
      return { index: idx + 1, start: start || '00:00:00,000', end: end || '00:00:02,000', text };
    })
    .filter(Boolean);
}

function serializeCuesToSrt(cues) {
  return cues
    .map((c, idx) => `${idx + 1}\n${c.start} --> ${c.end}\n${c.text}\n`)
    .join('\n');
}

function shiftSrtTimestamp(ts, deltaSec) {
  const match = ts.match(/^(\d{2}):(\d{2}):(\d{2}),(\d{3})$/);
  if (!match) return ts;
  const totalMs =
    Number(match[1]) * 3600000 +
    Number(match[2]) * 60000 +
    Number(match[3]) * 1000 +
    Number(match[4]) +
    Math.round(deltaSec * 1000);
  const clamped = Math.max(0, totalMs);
  const h = Math.floor(clamped / 3600000);
  const m = Math.floor((clamped % 3600000) / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const ms = clamped % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function PlanningStageView({ project, onSaveOutput, onRunStage, onNextStage, onApproveNext, actionBusy }) {
  const output = project.stages.planning.output;
  const stageStatus = project.stages?.planning?.status;
  const [scenes, setScenes] = useState(output?.scenes || []);
  const [summary, setSummary] = useState(output?.summary || '');
  const [hook, setHook] = useState(output?.hook || '');
  const [cta, setCta] = useState(output?.cta || '');
  const [savedToast, setSavedToast] = useState(false);
  const [genImgIdx, setGenImgIdx] = useState(null);
  const [focusedSceneIdx, setFocusedSceneIdx] = useState(null);
  const [expandedDetails, setExpandedDetails] = useState({});
  const [dragIdx, setDragIdx] = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const sceneRefs = useRef([]);

  useEffect(() => {
    setScenes(output?.scenes || []);
    setSummary(output?.summary || '');
    setHook(output?.hook || '');
    setCta(output?.cta || '');
  }, [output]);

  const jumpToScene = (idx) => {
    setFocusedSceneIdx(idx);
    sceneRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => setFocusedSceneIdx((prev) => (prev === idx ? null : prev)), 1800);
  };

  const toggleSceneDetails = (idx) => {
    setExpandedDetails((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleDropScene = (targetIdx) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      setDragOverIdx(null);
      return;
    }
    setScenes((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
    setDragIdx(null);
    setDragOverIdx(null);
  };

  if (stageStatus === 'running' && !output) {
    return (
      <StageRunningBanner
        stageLabel="التخطيط والسيناريو"
        agentLabel="وكيل التخطيط"
        latestLog={(project.logs || []).slice().reverse().find((l) => l.stage === 'planning')}
      />
    );
  }

  if (!output) {
    return (
      <StageEmptyState
        icon={FileText}
        title="ابدأ ببناء السيناريو وجدول المشاهد"
        description="سيقوم وكيل التخطيط بتحليل فكرة الفيديو والجمهور المستهدف لإنشاء الجملة الافتتاحية (Hook)، جدول المشاهد بالتوقيتات، والتعليق الصوتي."
        actionLabel="تشغيل مرحلة التخطيط"
        onRun={onRunStage}
        disabled={project.status === 'running' || !!actionBusy}
      />
    );
  }

  const updateScene = (idx, field, value) => {
    setScenes((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s)));
  };

  const addScene = () => {
    const lastEnd = scenes.length > 0 ? Number(scenes[scenes.length - 1].endSec) || 0 : 0;
    setScenes((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        title: `مشهد ${prev.length + 1}`,
        startSec: lastEnd,
        endSec: lastEnd + 5,
        narration: '',
        onScreenText: '',
        visualDirection: 'حركة نصية متزامنة مع هوية البراند',
      },
    ]);
  };

  const duplicateScene = (idx) => {
    const src = scenes[idx];
    const dur = Math.max(1, (Number(src.endSec) || 5) - (Number(src.startSec) || 0));
    const startSec = Number(src.endSec) || 0;
    const copy = {
      ...src,
      title: `${src.title} (نسخة)`,
      startSec,
      endSec: Number((startSec + dur).toFixed(1)),
    };
    setScenes((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
  };

  const deleteScene = (idx) => {
    setScenes((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveScene = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= scenes.length) return;
    setScenes((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const importFromProjectScript = () => {
    const lines = (project.script || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const total = Number(project.targetDuration) || 45;
    const step = total / lines.length;
    setScenes(
      lines.map((line, i) => ({
        id: i + 1,
        title: `مشهد ${i + 1}`,
        startSec: Number((i * step).toFixed(1)),
        endSec: Number(((i + 1) * step).toFixed(1)),
        narration: line,
        onScreenText: line.split(/\s+/).slice(0, 5).join(' '),
        visualDirection: 'تايبوجرافي حركي متزامن مع الإلقاء',
      }))
    );
  };

  const autoDistributeTimings = () => {
    if (scenes.length === 0) return;
    const total = Number(project.targetDuration) || 45;
    const weights = scenes.map((s) => Math.max(3, (s.narration || '').split(/\s+/).filter(Boolean).length));
    const sumWeights = weights.reduce((a, b) => a + b, 0);
    let cursor = 0;
    setScenes((prev) =>
      prev.map((s, i) => {
        const dur = i === prev.length - 1 ? total - cursor : Number(((weights[i] / sumWeights) * total).toFixed(1));
        const startSec = Number(cursor.toFixed(1));
        const endSec = Number((cursor + dur).toFixed(1));
        cursor = endSec;
        return { ...s, id: i + 1, startSec, endSec };
      })
    );
  };

  const totalDuration =
    scenes.length > 0 ? Math.max(...scenes.map((s) => Number(s.endSec) || 0)) : project.targetDuration || 45;
  const totalWords = scenes.reduce(
    (acc, s) => acc + ((s.narration || '').trim() ? s.narration.trim().split(/\s+/).length : 0),
    0
  );
  const estVoiceSec = Math.round(totalWords / 2.2);

  const handleSave = async () => {
    await onSaveOutput('planning', {
      ...output,
      summary,
      hook,
      cta,
      totalDuration,
      scenes: scenes.map((s, i) => ({ ...s, id: i + 1 })),
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleGenerateSceneImg = async (idx) => {
    setGenImgIdx(idx);
    try {
      const res = await api.generateSceneImage(project.id, idx, {
        imagePrompt: scenes[idx]?.imagePrompt,
      });
      if (res?.scene) {
        setScenes((prev) => prev.map((s, i) => (i === idx ? { ...s, ...res.scene } : s)));
      }
    } finally {
      setGenImgIdx(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Plan Header & Controls */}
      <div className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-cyan-400">جدول المشاهد والسيناريو</span>
            <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-lg bg-studio-recessed border border-studio-border-subtle text-slate-300">
              {scenes.length} مشاهد • {formatTimecode(totalDuration)}
            </span>
            {totalWords > 0 && (
              <span
                className={`font-mono text-[11px] px-2.5 py-0.5 rounded-lg border ${
                  estVoiceSec > totalDuration * 1.25
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-studio-recessed border-studio-border-subtle text-studio-secondary'
                }`}
                title="الوقت التقديري للإلقاء الصوتي مقارنة بمدة الفيديو"
              >
                {totalWords} كلمة (~{estVoiceSec}s إلقاء)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {project.script?.trim() && (
              <button
                type="button"
                onClick={importFromProjectScript}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-studio-s2 hover:bg-slate-800 border border-studio-border-subtle text-xs font-semibold text-slate-300"
              >
                <FileText className="w-3.5 h-3.5 text-amber-400" />
                <span>استيراد من النص</span>
              </button>
            )}
            <button
              type="button"
              onClick={autoDistributeTimings}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-studio-s2 hover:bg-slate-800 border border-studio-border-subtle text-xs font-semibold text-slate-300"
            >
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              <span>توزيع التوقيتات</span>
            </button>
            <button
              type="button"
              onClick={addScene}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-studio-s2 hover:bg-slate-800 border border-studio-border-subtle text-xs font-semibold text-slate-300"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <span>إضافة مشهد</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent text-xs font-bold transition"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savedToast ? 'تم الحفظ ✓' : 'حفظ الخطة'}</span>
            </button>
          </div>
        </div>

        {/* Visual Proportional Scene Timeline Strip */}
        {scenes.length > 0 && totalDuration > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono text-studio-muted">
              <span>00:00.0</span>
              <span>شريط توزيع المشاهد الزمني</span>
              <span>{formatTimecode(totalDuration)}</span>
            </div>
            <div className="h-8 rounded-xl bg-studio-recessed border border-studio-border-subtle p-1 flex gap-1 overflow-hidden">
              {scenes.map((s, idx) => {
                const dur = Math.max(0.5, (Number(s.endSec) || 0) - (Number(s.startSec) || 0));
                const pct = Math.max(4, (dur / totalDuration) * 100);
                const isFocused = focusedSceneIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => jumpToScene(idx)}
                    style={{ width: `${pct}%` }}
                    title={`الانتقال إلى مشهد ${idx + 1}: ${s.title} (${dur.toFixed(1)}s)`}
                    className={`h-full rounded-lg border px-2 flex items-center justify-between text-[10px] truncate cursor-pointer transition ${
                      isFocused
                        ? 'bg-cyan-500/35 border-cyan-400 text-white'
                        : 'bg-cyan-500/18 hover:bg-cyan-500/30 border-cyan-500/40 text-cyan-200'
                    }`}
                  >
                    <span className="font-bold truncate">{idx + 1}. {s.title}</span>
                    <span className="font-mono opacity-75 shrink-0 mr-1">{dur.toFixed(1)}s</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-3">
            <label className="block text-[11px] text-studio-secondary mb-1">ملخص الخطة الإنتاجية</label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3.5 py-2 text-xs text-white focus:border-studio-accent focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] text-studio-secondary mb-1">الجملة الافتتاحية (Hook)</label>
            <input
              type="text"
              value={hook}
              onChange={(e) => setHook(e.target.value)}
              className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3.5 py-2 text-xs text-amber-300 font-semibold focus:border-studio-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-studio-secondary mb-1">الدعوة للإجراء (CTA)</label>
            <input
              type="text"
              value={cta}
              onChange={(e) => setCta(e.target.value)}
              className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3.5 py-2 text-xs text-emerald-300 font-semibold focus:border-studio-accent focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Scenes List (Direct Manipulation: Drag & Drop + Progressive Disclosure) */}
      <div className="space-y-3">
        {scenes.map((scene, idx) => {
          const dur = Math.max(0, (Number(scene.endSec) || 0) - (Number(scene.startSec) || 0));
          const isDetailsOpen = !!expandedDetails[idx];
          const isFocused = focusedSceneIdx === idx;
          const isDragOver = dragOverIdx === idx && dragIdx !== idx;
          return (
            <div
              key={idx}
              ref={(el) => {
                sceneRefs.current[idx] = el;
              }}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverIdx !== idx) setDragOverIdx(idx);
              }}
              onDragLeave={() => setDragOverIdx((prev) => (prev === idx ? null : prev))}
              onDrop={() => handleDropScene(idx)}
              onDragEnd={() => {
                setDragIdx(null);
                setDragOverIdx(null);
              }}
              className={`rounded-2xl bg-studio-s1 border p-4 space-y-3 transition ${
                isDragOver
                  ? 'border-cyan-400 ring-2 ring-cyan-500/30 bg-cyan-500/5'
                  : isFocused
                    ? 'border-cyan-500 ring-2 ring-cyan-500/20'
                    : 'border-studio-border-subtle'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <span
                    className="p-1 rounded-md text-studio-muted hover:text-cyan-300 cursor-grab active:cursor-grabbing shrink-0"
                    title="اسحب لإعادة ترتيب المشهد"
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>
                  <span className="w-6 h-6 rounded-lg bg-cyan-500/20 text-cyan-300 text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={scene.title}
                    onChange={(e) => updateScene(idx, 'title', e.target.value)}
                    className="flex-1 max-w-xs rounded-lg bg-studio-recessed border border-studio-border-subtle px-2.5 py-1 text-xs font-bold text-white focus:border-studio-accent focus:outline-none"
                  />
                  <span className="text-[11px] font-mono text-studio-secondary px-2 py-0.5 rounded bg-studio-recessed border border-studio-border-subtle">
                    {dur.toFixed(1)}s
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1 bg-studio-recessed border border-studio-border-subtle rounded-lg px-2 py-1 font-mono text-[11px]">
                    <span className="text-studio-muted">من</span>
                    <input
                      type="number"
                      step="0.5"
                      value={scene.startSec}
                      onChange={(e) => updateScene(idx, 'startSec', Number(e.target.value))}
                      className="w-12 bg-transparent text-cyan-300 text-center focus:outline-none"
                    />
                    <span className="text-studio-muted">إلى</span>
                    <input
                      type="number"
                      step="0.5"
                      value={scene.endSec}
                      onChange={(e) => updateScene(idx, 'endSec', Number(e.target.value))}
                      className="w-12 bg-transparent text-cyan-300 text-center focus:outline-none"
                    />
                    <span className="text-studio-muted">ث</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => moveScene(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg bg-studio-s2 text-studio-secondary hover:text-white disabled:opacity-30"
                    title="تحريك لأعلى"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveScene(idx, 1)}
                    disabled={idx === scenes.length - 1}
                    className="p-1.5 rounded-lg bg-studio-s2 text-studio-secondary hover:text-white disabled:opacity-30"
                    title="تحريك لأسفل"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateScene(idx)}
                    className="p-1.5 rounded-lg bg-studio-s2 text-studio-secondary hover:text-cyan-400"
                    title="تكرار المشهد"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteScene(idx)}
                    className="p-1.5 rounded-lg bg-studio-s2 text-studio-secondary hover:text-rose-400"
                    title="حذف المشهد"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-studio-secondary mb-1">التعليق الصوتي / الكابشن</label>
                  <textarea
                    rows={2}
                    value={scene.narration}
                    onChange={(e) => updateScene(idx, 'narration', e.target.value)}
                    className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-2 text-xs text-slate-100 focus:border-studio-accent focus:outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] text-studio-secondary mb-1">النص الظاهر على الشاشة (Headline)</label>
                    <input
                      type="text"
                      value={scene.onScreenText}
                      onChange={(e) => updateScene(idx, 'onScreenText', e.target.value)}
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-2 text-xs text-cyan-300 font-bold focus:border-studio-accent focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-0.5">
                    <button
                      type="button"
                      onClick={() => toggleSceneDetails(idx)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-studio-secondary hover:text-cyan-300 transition"
                    >
                      {isDetailsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>تفاصيل الإخراج البصري والصور</span>
                      {scene.imageUrl && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="توجد صورة مولدة" />}
                    </button>
                  </div>
                </div>
              </div>

              {isDetailsOpen && (
                <div className="pt-3 border-t border-studio-border-subtle/80 grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-studio-secondary mb-1">التوجيه البصري</label>
                    <input
                      type="text"
                      value={scene.visualDirection || ''}
                      onChange={(e) => updateScene(idx, 'visualDirection', e.target.value)}
                      className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-1.5 text-[11px] text-slate-300 focus:border-studio-accent focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="flex-1 min-w-[140px]">
                      <label className="block text-[11px] text-studio-secondary mb-1">نمط المشهد البصري</label>
                      <select
                        value={scene.visualType || 'hero-hook'}
                        onChange={(e) => updateScene(idx, 'visualType', e.target.value)}
                        className="w-full rounded-lg bg-studio-recessed border border-studio-border-subtle px-2.5 py-1.5 text-[11px] text-slate-200 focus:border-studio-accent focus:outline-none"
                      >
                        {VISUAL_TYPES.map((vt) => (
                          <option key={vt.id} value={vt.id}>{vt.label}</option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleGenerateSceneImg(idx)}
                      disabled={genImgIdx === idx}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-studio-s2 hover:bg-slate-800 border border-studio-border-subtle text-[11px] font-semibold text-cyan-300 disabled:opacity-50"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{genImgIdx === idx ? 'جاري التوليد...' : scene.imageUrl ? 'تجديد الصورة' : 'توليد صورة'}</span>
                    </button>
                    {scene.imageUrl && (
                      <img
                        src={scene.imageUrl}
                        alt=""
                        className="w-8 h-8 rounded-lg object-cover border border-cyan-500/40 shrink-0"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {stageStatus === 'completed' && (
        <StageNextStepBar
          nextStageLabel="المخرج والأصول"
          isWaitingApproval={project.status === 'waiting_approval' && project.currentStage === 'planning'}
          onNext={onNextStage}
          onApproveNext={onApproveNext}
          busy={!!actionBusy}
        />
      )}
    </div>
  );
}

export function DirectorStageView({
  project,
  onRunStage,
  onNextStage,
  onApproveNext,
  onGoToPlanning,
  onOpenMediaLibrary,
  actionBusy,
}) {
  const output = project.stages?.director?.output;
  const stageStatus = project.stages?.director?.status;
  const planningDone = project.stages?.planning?.status === 'completed';

  if (stageStatus === 'running' && !output) {
    return (
      <StageRunningBanner
        stageLabel="المخرج والأصول"
        agentLabel="وكيل الإخراج"
        latestLog={(project.logs || []).slice().reverse().find((l) => l.stage === 'director')}
      />
    );
  }

  if (!output) {
    return (
      <StageEmptyState
        icon={Film}
        title="لوحة المشاهد وربط الأصول البصرية (Storyboard)"
        description="يربط وكيل الإخراج كل مشهد في السيناريو بالخامات المناسبة من مكتبة الخامات، أو يحدد القوالب المصممة والملفات الناقصة."
        actionLabel="تشغيل مرحلة الإخراج"
        onRun={onRunStage}
        disabled={project.status === 'running' || !!actionBusy}
        prerequisiteHint={!planningDone ? 'يُفضّل تشغيل مرحلة التخطيط أولاً لتوليد جدول المشاهد.' : null}
        onGoToPrerequisite={onGoToPlanning}
        prerequisiteLabel="الانتقال إلى التخطيط"
      />
    );
  }

  const shots = output.shots || [];

  return (
    <div className="space-y-4">
      {output.missing_assets?.length > 0 && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-bold mb-1">ملفات مطلوبة غير متوفرة في مكتبة الخامات:</div>
            <ul className="list-disc pr-5 space-y-0.5">
              {output.missing_assets.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>
          {onOpenMediaLibrary && (
            <button
              type="button"
              onClick={onOpenMediaLibrary}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition shrink-0"
            >
              رفع الملفات في مكتبة الخامات
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {shots.map((sh, i) => (
          <div key={sh.id || i} className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-4 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-white min-w-0">
                <span className="w-6 h-6 rounded-lg bg-cyan-500/15 text-cyan-300 text-[11px] font-bold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <span className="truncate">{sh.title}</span>
              </div>
              <span className="font-mono text-cyan-400 shrink-0">{sh.startSec}s → {sh.endSec}s</span>
            </div>
            <div className="text-studio-secondary">
              الأصل المستخدم:{' '}
              <span className="text-slate-200 font-semibold">{sh.assetName || 'قالب نصي مصمم'}</span>{' '}
              <span className="text-[11px] text-studio-muted">({sh.assetType})</span>
            </div>
            {sh.assetReason && <div className="text-[11px] text-studio-muted leading-relaxed">{sh.assetReason}</div>}
          </div>
        ))}
      </div>

      {stageStatus === 'completed' && (
        <StageNextStepBar
          nextStageLabel="الموشن جرافيك"
          isWaitingApproval={project.status === 'waiting_approval' && project.currentStage === 'director'}
          onNext={onNextStage}
          onApproveNext={onApproveNext}
          busy={!!actionBusy}
        />
      )}
    </div>
  );
}

export function MotionStageView({
  project,
  onUpdateProject,
  onRegenerateMotion,
  onNotify,
  onRunStage,
  onNextStage,
  onApproveNext,
  onGoToPlanning,
  actionBusy,
}) {
  const output = project.stages.motion.output;
  const stageStatus = project.stages?.motion?.status;
  const planningDone = project.stages?.planning?.status === 'completed';
  const plan = project.stages.planning.output;
  const iframeRef = useRef(null);
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [previewMode, setPreviewMode] = useState(project.format === 'youtube' ? 'youtube' : 'reels');
  const [scrubTime, setScrubTime] = useState(0);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [panelTab, setPanelTab] = useState('scenes'); // 'scenes' | 'style' | 'code'
  const [motionSettings, setMotionSettings] = useState(
    project.motionSettings || {
      theme: 'kinetic',
      animationSpeed: 'normal',
      showProgressBar: true,
      showSceneBadge: true,
    }
  );
  const [code, setCode] = useState('');
  const [loadingCode, setLoadingCode] = useState(false);
  const [savingCode, setSavingCode] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const isYoutube = project.format === 'youtube' || (project.format === 'both' && previewMode === 'youtube');
  const totalDuration = plan?.totalDuration || project.targetDuration || 45;
  const audioUrl = output?.audioUrl || project.stages?.montage?.output?.audioUrl || project.stages?.montage?.output?.voiceUrl || null;

  useEffect(() => {
    setPreviewMode(project.format === 'youtube' ? 'youtube' : 'reels');
  }, [project.id, project.format]);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.data?.type === 'TIMEUPDATE') {
        setScrubTime(Number(e.data.time) || 0);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    setMotionSettings(
      project.motionSettings || {
        theme: 'kinetic',
        animationSpeed: 'normal',
        showProgressBar: true,
        showSceneBadge: true,
      }
    );
  }, [project.id, project.motionSettings]);

  useEffect(() => {
    if (panelTab === 'code' && output) {
      setLoadingCode(true);
      api
        .getMotionCode(project.id)
        .then((res) => setCode(res.code || ''))
        .finally(() => setLoadingCode(false));
    }
  }, [panelTab, project.id, output]);

  if (stageStatus === 'running' && !output) {
    return (
      <StageRunningBanner
        stageLabel="الموشن جرافيك"
        agentLabel="وكيل الموشن"
        latestLog={(project.logs || []).slice().reverse().find((l) => l.stage === 'motion')}
      />
    );
  }

  if (!output) {
    return (
      <StageEmptyState
        icon={Clapperboard}
        title="توليد مشاهد الموشن جرافيك البرمجية"
        description="سيقوم وكيل الموشن جرافيك ببناء مشاهد متحركة متزامنة مع السيناريو وهوية البراند مع معاينة حية وتعديل فوري."
        actionLabel="تشغيل مرحلة الموشن"
        onRun={onRunStage}
        disabled={project.status === 'running' || !!actionBusy}
        prerequisiteHint={!planningDone ? 'يُفضّل تشغيل مرحلة التخطيط أولاً لتوليد المشاهد.' : null}
        onGoToPrerequisite={onGoToPlanning}
        prerequisiteLabel="الانتقال إلى التخطيط"
      />
    );
  }

  const togglePlay = () => {
    const next = !playing;
    setPlaying(next);
    iframeRef.current?.contentWindow?.postMessage({ type: 'TOGGLE', playing: next }, '*');
    if (audioRef.current) {
      if (next) {
        audioRef.current.currentTime = scrubTime;
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
      }
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (audioRef.current) audioRef.current.muted = next;
  };

  const seekTo = (sec) => {
    const t = Number(sec) || 0;
    setScrubTime(t);
    iframeRef.current?.contentWindow?.postMessage({ type: 'SEEK', time: t }, '*');
    if (audioRef.current) {
      audioRef.current.currentTime = t;
    }
  };

  const handleSaveMotionStyle = async () => {
    await onUpdateProject?.({ motionSettings });
    await onRegenerateMotion?.();
    setReloadNonce((n) => n + 1);
  };

  const handleSaveCode = async () => {
    setSavingCode(true);
    try {
      await api.saveMotionCode(project.id, code);
      setReloadNonce((n) => n + 1);
      onNotify?.('تم حفظ كود الموشن وتحديث المعاينة', 'success');
    } finally {
      setSavingCode(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Studio Monitor */}
      <div className="lg:col-span-7 flex flex-col items-center rounded-2xl studio-grid-bg border border-studio-border-subtle p-5">
        <div className="w-full flex items-center justify-between mb-3 gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-studio-secondary">
              MONITOR • {output.resolution} • {output.fps} FPS
            </span>
            {audioUrl && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
                <Volume2 className="w-3 h-3" />
                <span>صوت وموسيقى</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {project.format === 'both' && output.youtubePreviewUrl && (
              <div className="flex bg-studio-s1 rounded-lg p-0.5 border border-studio-border-subtle text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setPreviewMode('reels')}
                  className={`px-2 py-0.5 rounded ${previewMode === 'reels' ? 'bg-cyan-500 text-slate-950' : 'text-studio-secondary'}`}
                >
                  9:16
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('youtube')}
                  className={`px-2 py-0.5 rounded ${previewMode === 'youtube' ? 'bg-cyan-500 text-slate-950' : 'text-studio-secondary'}`}
                >
                  16:9
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowSafeZone((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                showSafeZone
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                  : 'bg-studio-s1 border-studio-border-subtle text-studio-secondary hover:text-white'
              }`}
              title="إظهار مناطق الأمان لمنصات Reels و TikTok"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>مناطق الأمان</span>
            </button>
            <a
              href={isYoutube && output.youtubePreviewUrl ? output.youtubePreviewUrl : output.previewUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-studio-s1 border border-studio-border-subtle text-[11px] text-slate-300 hover:text-white"
            >
              <ExternalLink className="w-3.5 h-3.5 text-cyan-400" />
              <span>ملء الشاشة</span>
            </a>
          </div>
        </div>

        <div
          className={`relative overflow-hidden rounded-2xl border border-slate-700/80 shadow-2xl bg-slate-950 ${
            isYoutube ? 'w-full aspect-video' : 'w-[270px] sm:w-[310px] aspect-[9/16]'
          }`}
        >
          <iframe
            ref={iframeRef}
            sandbox="allow-scripts"
            src={`${isYoutube && output.youtubePreviewUrl ? output.youtubePreviewUrl : output.previewUrl}?t=${encodeURIComponent(project.stages.motion.updatedAt || '')}-${reloadNonce}`}
            title="Motion Preview"
            className="w-full h-full border-0"
          />
          {audioUrl && (
            <audio
              ref={audioRef}
              src={`${audioUrl}?t=${encodeURIComponent(project.stages.motion.updatedAt || project.stages.montage?.updatedAt || '')}`}
              muted={muted}
              loop
            />
          )}

          {/* Safe-Zone Guide Overlay */}
          {showSafeZone && !isYoutube && (
            <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-3">
              <div className="h-10 border border-dashed border-amber-400/60 bg-amber-500/10 rounded flex items-center justify-center text-[10px] font-mono text-amber-300">
                TOP SAFE ZONE
              </div>
              <div className="flex justify-end">
                <div className="w-10 h-32 border border-dashed border-amber-400/60 bg-amber-500/10 rounded flex items-center justify-center text-[9px] font-mono text-amber-300 [writing-mode:vertical-rl]">
                  UI ICONS
                </div>
              </div>
              <div className="h-16 border border-dashed border-rose-400/60 bg-rose-500/10 rounded flex items-center justify-center text-[10px] font-mono text-rose-300">
                BOTTOM CAPTION / UI MARGIN
              </div>
            </div>
          )}
        </div>

        {/* Timeline Scrubber */}
        <div className="w-full mt-4 rounded-xl bg-studio-s1 border border-studio-border-subtle p-3">
          <div className="flex items-center gap-3">
            <button
              onClick={togglePlay}
              className="p-2 rounded-lg bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent transition"
              title={playing ? 'إيقاف' : 'تشغيل'}
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              onClick={() => seekTo(0)}
              className="p-2 rounded-lg bg-studio-s2 hover:bg-slate-800 text-slate-300 border border-studio-border-subtle"
              title="العودة للبداية"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            {audioUrl && (
              <button
                type="button"
                onClick={toggleMute}
                className="p-2 rounded-lg bg-studio-s2 hover:bg-slate-800 text-slate-300 border border-studio-border-subtle"
                title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              >
                {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
              </button>
            )}
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={0.1}
              value={scrubTime}
              onChange={(e) => seekTo(e.target.value)}
              className="flex-1 accent-cyan-400 cursor-pointer"
            />
            <span className="font-mono text-xs text-cyan-300 w-24 text-left">
              {formatTimecode(scrubTime)} / {formatTimecode(totalDuration)}
            </span>
          </div>

          {/* Direct Manipulation: Clickable Scene Jump Markers */}
          {(plan?.scenes || []).length > 0 && (
            <div className="mt-2.5 pt-2.5 border-t border-studio-border-subtle/70 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-studio-muted ml-1">قفز سريع للمشاهد:</span>
              {plan.scenes.map((sc, i) => {
                const start = Number(sc.startSec) || 0;
                const end = Number(sc.endSec) || start + 5;
                const isCurrent = scrubTime >= start && scrubTime < end;
                return (
                  <button
                    key={sc.id || i}
                    type="button"
                    onClick={() => seekTo(start)}
                    title={`الانتقال إلى ${sc.title} (${start}s)`}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono transition cursor-pointer ${
                      isCurrent
                        ? 'bg-cyan-500 text-slate-950 font-bold'
                        : 'bg-studio-s2 hover:bg-slate-800 text-slate-300 border border-studio-border-subtle'
                    }`}
                  >
                    {i + 1}. {start}s
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Control Panel: Scenes | Style | Code */}
      <div className="lg:col-span-5 rounded-2xl bg-studio-s1 border border-studio-border-subtle overflow-hidden">
        <div className="flex border-b border-studio-border-subtle bg-studio-recessed/60 p-1.5 gap-1">
          {[
            { id: 'scenes', label: 'المشاهد', icon: ListChecks },
            { id: 'style', label: 'نمط الموشن', icon: Sliders },
            { id: 'code', label: 'محرر الكود', icon: Code2 },
          ].map((t) => {
            const Icon = t.icon;
            const active = panelTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setPanelTab(t.id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition ${
                  active ? 'bg-studio-s2 text-cyan-300 border border-cyan-500/40' : 'text-studio-secondary hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-4">
          {panelTab === 'scenes' && (
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {(plan?.scenes || []).map((s, idx) => (
                <button
                  key={s.id}
                  onClick={() => seekTo(s.startSec + 0.1)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-studio-recessed hover:bg-studio-s2 border border-studio-border-subtle text-right transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded bg-cyan-500/15 text-cyan-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-200 truncate">{s.title}</div>
                      <div className="text-[11px] text-studio-muted truncate">{s.onScreenText}</div>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-cyan-400 shrink-0">
                    {s.startSec}s → {s.endSec}s
                  </span>
                </button>
              ))}
            </div>
          )}

          {panelTab === 'style' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">القالب البصري للحركة</label>
                <div className="grid grid-cols-1 gap-2">
                  {MOTION_THEMES.map((th) => (
                    <button
                      type="button"
                      key={th.id}
                      onClick={() => setMotionSettings({ ...motionSettings, theme: th.id })}
                      className={`p-3 rounded-xl border text-right transition ${
                        motionSettings.theme === th.id
                          ? 'bg-cyan-500/15 border-cyan-500 text-cyan-200'
                          : 'bg-studio-recessed border-studio-border-subtle text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-bold">{th.label}</div>
                      <div className="text-[11px] opacity-75">{th.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">سرعة الانتقالات</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'slow', label: 'هادئ' },
                    { id: 'normal', label: 'متوازن' },
                    { id: 'fast', label: 'سريع' },
                  ].map((sp) => (
                    <button
                      type="button"
                      key={sp.id}
                      onClick={() => setMotionSettings({ ...motionSettings, animationSpeed: sp.id })}
                      className={`py-2 rounded-xl border text-xs font-bold ${
                        motionSettings.animationSpeed === sp.id
                          ? 'bg-cyan-500/15 border-cyan-500 text-cyan-200'
                          : 'bg-studio-recessed border-studio-border-subtle text-studio-secondary'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between p-2.5 rounded-xl bg-studio-recessed border border-studio-border-subtle cursor-pointer">
                  <span className="text-xs text-slate-300">شريط التقدم</span>
                  <input
                    type="checkbox"
                    checked={motionSettings.showProgressBar !== false}
                    onChange={(e) =>
                      setMotionSettings({ ...motionSettings, showProgressBar: e.target.checked })
                    }
                    className="accent-cyan-500 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-xl bg-studio-recessed border border-studio-border-subtle cursor-pointer">
                  <span className="text-xs text-slate-300">شارة المشهد</span>
                  <input
                    type="checkbox"
                    checked={motionSettings.showSceneBadge !== false}
                    onChange={(e) =>
                      setMotionSettings({ ...motionSettings, showSceneBadge: e.target.checked })
                    }
                    className="accent-cyan-500 w-4 h-4"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={handleSaveMotionStyle}
                className="w-full py-2.5 rounded-xl bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>حفظ وتحديث الموشن جرافيك</span>
              </button>
            </div>
          )}

          {panelTab === 'code' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono text-studio-secondary">projects/motion/{project.id}/index.html</span>
                <button
                  type="button"
                  onClick={handleSaveCode}
                  disabled={savingCode || loadingCode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent text-xs font-bold disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingCode ? 'جاري الحفظ...' : 'حفظ وتحديث المعاينة'}</span>
                </button>
              </div>
              <textarea
                rows={16}
                dir="ltr"
                value={loadingCode ? 'Loading...' : code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle p-3 font-mono text-[11px] text-cyan-100 focus:border-studio-accent focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>
    </div>

    {stageStatus === 'completed' && (
      <StageNextStepBar
        nextStageLabel="المونتاج والترجمة"
        isWaitingApproval={project.status === 'waiting_approval' && project.currentStage === 'motion'}
        onNext={onNextStage}
        onApproveNext={onApproveNext}
        busy={!!actionBusy}
      />
    )}
  </div>
  );
}

export function MontageStageView({
  project,
  assets = [],
  onSaveOutput,
  onUpdateProject,
  onRegenerateMontage,
  onRunStage,
  onNextStage,
  onApproveNext,
  onGoToPlanning,
  actionBusy,
}) {
  const output = project.stages.montage.output;
  const stageStatus = project.stages?.montage?.status;
  const planningDone = project.stages?.planning?.status === 'completed';
  const [srtText, setSrtText] = useState(output?.srtContent || '');
  const [cues, setCues] = useState(() => parseSrtToCues(output?.srtContent || ''));
  const [cutPlan, setCutPlan] = useState(output?.cutPlan || []);
  const [editorMode, setEditorMode] = useState('visual'); // 'visual' | 'raw'
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const raw = output?.srtContent || '';
    setSrtText(raw);
    setCues(parseSrtToCues(raw));
    setCutPlan(output?.cutPlan || []);
  }, [output]);

  if (stageStatus === 'running' && !output) {
    return (
      <StageRunningBanner
        stageLabel="المونتاج والترجمة"
        agentLabel="وكيل المونتاج"
        latestLog={(project.logs || []).slice().reverse().find((l) => l.stage === 'montage')}
      />
    );
  }

  if (!output) {
    return (
      <StageEmptyState
        icon={Captions}
        title="توليد التعليق الصوتي والترجمة المتزامنة"
        description="سيقوم وكيل المونتاج بتوليد التعليق الصوتي العربي وملف الترجمة المتزامنة (SRT) وجدول تقطيع الكليبات مع الموسيقى الخلفية."
        actionLabel="تشغيل مرحلة المونتاج"
        onRun={onRunStage}
        disabled={project.status === 'running' || !!actionBusy}
        prerequisiteHint={!planningDone ? 'يُفضّل تشغيل مرحلة التخطيط أولاً لتوليد النص المنطوق.' : null}
        onGoToPrerequisite={onGoToPlanning}
        prerequisiteLabel="الانتقال إلى التخطيط"
      />
    );
  }

  const updateCue = (idx, field, val) => {
    const next = cues.map((c, i) => (i === idx ? { ...c, [field]: val } : c));
    setCues(next);
    setSrtText(serializeCuesToSrt(next));
  };

  const deleteCue = (idx) => {
    const next = cues.filter((_, i) => i !== idx);
    setCues(next);
    setSrtText(serializeCuesToSrt(next));
  };

  const addCue = () => {
    const lastEnd = cues.length > 0 ? cues[cues.length - 1].end : '00:00:00,000';
    const next = [...cues, { index: cues.length + 1, start: lastEnd, end: lastEnd, text: 'سطر ترجمة جديد' }];
    setCues(next);
    setSrtText(serializeCuesToSrt(next));
  };

  const shiftAllCues = (deltaSec) => {
    const next = cues.map((c) => ({
      ...c,
      start: shiftSrtTimestamp(c.start, deltaSec),
      end: shiftSrtTimestamp(c.end, deltaSec),
    }));
    setCues(next);
    setSrtText(serializeCuesToSrt(next));
  };

  const switchMode = (mode) => {
    if (mode === 'visual') setCues(parseSrtToCues(srtText));
    else setSrtText(serializeCuesToSrt(cues));
    setEditorMode(mode);
  };

  const updateCutClip = (idx, clip) => {
    setCutPlan((prev) => prev.map((item, i) => (i === idx ? { ...item, sourceClip: clip } : item)));
  };

  const handleSave = async () => {
    const finalSrt = editorMode === 'visual' ? serializeCuesToSrt(cues) : srtText;
    await onSaveOutput('montage', {
      ...output,
      srtContent: finalSrt,
      cueCount: parseSrtToCues(finalSrt).length,
      cutPlan,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const downloadSrt = () => {
    const content = editorMode === 'visual' ? serializeCuesToSrt(cues) : srtText;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.id}-subs.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const videoClips = assets.filter((a) => a.type === 'video');
  const planScenes = project.stages?.planning?.output?.scenes || [];
  const totalDur =
    project.stages?.planning?.output?.totalDuration ||
    (planScenes.length ? Math.max(...planScenes.map((s) => Number(s.endSec) || 0)) : project.targetDuration || 45);

  return (
    <div className="space-y-4">
      {/* Multi-Track Alignment Strip */}
      {planScenes.length > 0 && (
        <div className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-studio-secondary">
            <span>TIMELINE TRACKS</span>
            <span>{formatTimecode(totalDur)}</span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-16 text-[10px] font-bold text-studio-secondary shrink-0">المشاهد</span>
              <div className="flex-1 h-5 rounded-lg bg-studio-recessed border border-studio-border-subtle p-0.5 flex gap-0.5">
                {planScenes.map((s, i) => {
                  const pct = Math.max(4, (((Number(s.endSec) || 0) - (Number(s.startSec) || 0)) / totalDur) * 100);
                  return (
                    <div
                      key={i}
                      style={{ width: `${pct}%` }}
                      title={s.title}
                      className="h-full rounded bg-cyan-500/25 border border-cyan-500/40 px-1.5 text-[9px] text-cyan-200 truncate flex items-center"
                    >
                      {s.title}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-16 text-[10px] font-bold text-studio-secondary shrink-0">الترجمة</span>
              <div className="flex-1 h-4 rounded-lg bg-studio-recessed border border-studio-border-subtle p-0.5 flex gap-0.5">
                {cues.map((c, i) => (
                  <div
                    key={i}
                    style={{ width: `${100 / Math.max(1, cues.length)}%` }}
                    title={c.text}
                    className="h-full rounded-sm bg-amber-500/30 border border-amber-500/40"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Voiceover Studio & Quick Voice Re-gen */}
      <div className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
              <Volume2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">استوديو التعليق الصوتي (Neural TTS)</div>
              <div className="text-[11px] text-studio-secondary">
                {output.voiceUrl ? 'تم توليد الصوت ومزامنته مع الترجمة والمشاهد' : 'لم يتم توليد ملف صوتي (أو تم استخدام صوت خارجي)'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={project.ttsVoice || 'Sulafat'}
              onChange={(e) => onUpdateProject?.({ ttsVoice: e.target.value })}
              className="rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-1.5 text-xs text-white"
            >
              {TTS_VOICES.map((v) => (
                <option key={v.id} value={v.id}>{v.label}</option>
              ))}
            </select>
            <select
              value={project.ttsRate || '+0%'}
              onChange={(e) => onUpdateProject?.({ ttsRate: e.target.value })}
              className="rounded-xl bg-studio-recessed border border-studio-border-subtle px-2.5 py-1.5 text-xs text-white"
            >
              {TTS_RATES.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
            <select
              value={project.audioSettings?.bgmPreset ?? 'none'}
              onChange={(e) =>
                onUpdateProject?.({
                  audioSettings: { ...(project.audioSettings || {}), bgmPreset: e.target.value },
                })
              }
              className="rounded-xl bg-studio-recessed border border-studio-border-subtle px-2.5 py-1.5 text-xs text-cyan-200"
              title="الموسيقى الخلفية"
            >
              {BGM_PRESETS.map((b) => (
                <option key={b.id} value={b.id}>{b.label}</option>
              ))}
            </select>
            <input
              type="text"
              dir="ltr"
              value={project.audioSettings?.customBgmAsset || ''}
              onChange={(e) =>
                onUpdateProject?.({
                  audioSettings: { ...(project.audioSettings || {}), customBgmAsset: e.target.value },
                })
              }
              placeholder="ملف موسيقى من raw/ (مثال: bgm.mp3)"
              className="w-48 rounded-xl bg-studio-recessed border border-studio-border-subtle px-2.5 py-1.5 text-xs text-white font-mono placeholder:text-studio-muted"
              title="اسم ملف الموسيقى المرخصة داخل مجلد raw/"
            />
            {onRegenerateMontage && (
              <button
                type="button"
                onClick={onRegenerateMontage}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-studio-s2 hover:bg-slate-800 border border-studio-border-subtle text-xs font-bold text-cyan-300"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة توليد الصوت والترجمة</span>
              </button>
            )}
          </div>
        </div>

        {(output.audioUrl || output.voiceUrl) && (
          <div className="flex items-center gap-3 pt-2 border-t border-studio-border-subtle">
            <audio
              controls
              src={`${output.audioUrl || output.voiceUrl}?t=${encodeURIComponent(project.stages.montage.updatedAt || '')}`}
              className="w-full h-9"
            />
            <a
              href={output.audioUrl || output.voiceUrl}
              download
              className="p-2 rounded-xl bg-studio-s2 hover:bg-slate-800 border border-studio-border-subtle text-cyan-400 shrink-0"
              title="تحميل الصوت"
            >
              <Download className="w-4 h-4" />
            </a>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Subtitle Editor */}
        <div className="lg:col-span-7 rounded-2xl bg-studio-s1 border border-studio-border-subtle p-4 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h4 className="text-sm font-bold text-white">محرر الترجمة المتزامنة (subs.srt)</h4>
              <p className="text-[11px] text-studio-secondary">{cues.length} سطر ترجمة</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {editorMode === 'visual' && cues.length > 0 && (
                <div className="flex items-center gap-1 bg-studio-recessed border border-studio-border-subtle rounded-lg px-2 py-1 text-[10px]">
                  <span className="text-studio-secondary">إزاحة الكل:</span>
                  <button
                    type="button"
                    onClick={() => shiftAllCues(-0.5)}
                    className="px-1.5 py-0.5 rounded bg-studio-s2 text-slate-300 hover:text-white font-mono"
                  >
                    -0.5s
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftAllCues(0.5)}
                    className="px-1.5 py-0.5 rounded bg-studio-s2 text-slate-300 hover:text-white font-mono"
                  >
                    +0.5s
                  </button>
                </div>
              )}

              <div className="flex bg-studio-recessed rounded-lg p-0.5 border border-studio-border-subtle">
                <button
                  type="button"
                  onClick={() => switchMode('visual')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold ${
                    editorMode === 'visual' ? 'bg-cyan-500 text-slate-950' : 'text-studio-secondary'
                  }`}
                >
                  <ListChecks className="w-3 h-3" />
                  <span>مرئي</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('raw')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold ${
                    editorMode === 'raw' ? 'bg-cyan-500 text-slate-950' : 'text-studio-secondary'
                  }`}
                >
                  <FileCode2 className="w-3 h-3" />
                  <span>SRT خام</span>
                </button>
              </div>
              <button
                type="button"
                onClick={downloadSrt}
                title="تحميل ملف الترجمة SRT"
                className="p-1.5 rounded-xl bg-studio-s2 hover:bg-slate-800 border border-studio-border-subtle text-cyan-400"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent text-xs font-bold"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saved ? 'تم الحفظ ✓' : 'حفظ التعديلات'}</span>
              </button>
            </div>
          </div>

          {editorMode === 'visual' ? (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {cues.map((c, idx) => (
                <div key={idx} className="rounded-xl bg-studio-recessed border border-studio-border-subtle p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-mono text-[11px]" dir="ltr">
                      <span className="text-studio-muted">#{idx + 1}</span>
                      <input
                        type="text"
                        value={c.start}
                        onChange={(e) => updateCue(idx, 'start', e.target.value)}
                        className="w-28 bg-studio-s2 border border-studio-border-subtle rounded px-1.5 py-0.5 text-cyan-300 text-center"
                      />
                      <span className="text-studio-muted">→</span>
                      <input
                        type="text"
                        value={c.end}
                        onChange={(e) => updateCue(idx, 'end', e.target.value)}
                        className="w-28 bg-studio-s2 border border-studio-border-subtle rounded px-1.5 py-0.5 text-cyan-300 text-center"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCue(idx)}
                      className="p-1 text-studio-muted hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={c.text}
                    onChange={(e) => updateCue(idx, 'text', e.target.value)}
                    className="w-full rounded-lg bg-studio-s2 border border-studio-border-subtle px-2.5 py-1.5 text-xs text-white focus:border-studio-accent focus:outline-none"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={addCue}
                className="w-full py-2 rounded-xl border border-dashed border-studio-border-subtle hover:border-cyan-500/50 text-xs text-studio-secondary hover:text-cyan-300 flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة سطر ترجمة</span>
              </button>
            </div>
          ) : (
            <textarea
              rows={15}
              dir="ltr"
              value={srtText}
              onChange={(e) => setSrtText(e.target.value)}
              className="w-full flex-1 rounded-xl bg-studio-recessed border border-studio-border-subtle p-3 font-mono text-xs text-slate-200 focus:border-studio-accent focus:outline-none"
            />
          )}
        </div>

        {/* Cut Plan Editor */}
        <div className="lg:col-span-5 rounded-2xl bg-studio-s1 border border-studio-border-subtle p-4 space-y-3">
          <div>
            <h4 className="text-sm font-bold text-white">جدول التقطيع والمصادر (Cut Plan)</h4>
            <p className="text-[11px] text-studio-secondary">اختر مصدر الفيديو لكل مشهد ثم اضغط «حفظ التعديلات»</p>
          </div>
          <div className="space-y-2 max-h-[380px] overflow-y-auto">
            {cutPlan.map((item, idx) => (
              <div
                key={item.sceneId || idx}
                className="rounded-xl bg-studio-recessed border border-studio-border-subtle p-3 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">{item.sceneTitle}</span>
                  <span className="font-mono text-[11px] text-cyan-400">
                    {item.startSec}s - {item.endSec}s
                  </span>
                </div>
                <select
                  value={item.sourceClip}
                  onChange={(e) => updateCutClip(idx, e.target.value)}
                  className="w-full rounded-lg bg-studio-s2 border border-studio-border-subtle px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:border-studio-accent focus:outline-none"
                >
                  <option value="motion-canvas">motion-canvas (الموشن البرمجي)</option>
                  {videoClips.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      </div>

      {stageStatus === 'completed' && (
        <StageNextStepBar
          nextStageLabel="الأغلفة والهوية"
          isWaitingApproval={project.status === 'waiting_approval' && project.currentStage === 'montage'}
          onNext={onNextStage}
          onApproveNext={onApproveNext}
          busy={!!actionBusy}
        />
      )}
    </div>
  );
}

export function CoversStageView({
  project,
  onSelectCover,
  onRegenerateCovers,
  onUpdateProject,
  onRunStage,
  onNextStage,
  onApproveNext,
  actionBusy,
}) {
  const output = project.stages.covers.output;
  const stageStatus = project.stages?.covers?.status;
  const [ov, setOv] = useState(
    project.coverOverrides || {
      headline: '',
      subheadline: '',
      badge: '',
      metricValue: '',
      metricLabel: '',
    }
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOv(
      project.coverOverrides || {
        headline: '',
        subheadline: '',
        badge: '',
        metricValue: '',
        metricLabel: '',
      }
    );
  }, [project.id, project.coverOverrides]);

  if (stageStatus === 'running' && !output) {
    return (
      <StageRunningBanner
        stageLabel="الأغلفة والهوية"
        agentLabel="وكيل الأغلفة"
        latestLog={(project.logs || []).slice().reverse().find((l) => l.stage === 'covers')}
      />
    );
  }

  if (!output) {
    return (
      <StageEmptyState
        icon={ImageIcon}
        title="تصميم بدائل الأغلفة المتوافقة مع الهوية"
        description="سيقوم وكيل الأغلفة بتصميم 3 بدائل أغلفة مختلفة متوافقة مع ألوان وخطوط البراند لتختار الأنسب للنشر."
        actionLabel="تشغيل مرحلة الأغلفة"
        onRun={onRunStage}
        disabled={project.status === 'running' || !!actionBusy}
      />
    );
  }

  const handleApplyCoverText = async () => {
    setSaving(true);
    try {
      await onUpdateProject?.({ coverOverrides: ov });
      await onRegenerateCovers?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Cover Content Customizer */}
      <div className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-bold text-white">تخصيص نصوص الأغلفة</span>
          </div>
          <button
            type="button"
            onClick={handleApplyCoverText}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent text-xs font-bold disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{saving ? 'جاري التحديث...' : 'حفظ وتحديث الأغلفة'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-studio-secondary mb-1">العنوان الرئيسي على الغلاف</label>
            <input
              type="text"
              value={ov.headline || ''}
              onChange={(e) => setOv({ ...ov, headline: e.target.value })}
              placeholder={project.title}
              className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-1.5 text-xs text-white focus:border-studio-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-studio-secondary mb-1">العنوان الفرعي</label>
            <input
              type="text"
              value={ov.subheadline || ''}
              onChange={(e) => setOv({ ...ov, subheadline: e.target.value })}
              placeholder="وصف مختصر جاذب..."
              className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-1.5 text-xs text-white focus:border-studio-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-studio-secondary mb-1">الشارة (Badge)</label>
            <input
              type="text"
              value={ov.badge || ''}
              onChange={(e) => setOv({ ...ov, badge: e.target.value })}
              placeholder="مثال: دليل عملي"
              className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-1.5 text-xs text-white focus:border-studio-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-studio-secondary mb-1">الرقم البارز (بديل 3)</label>
            <input
              type="text"
              dir="ltr"
              value={ov.metricValue || ''}
              onChange={(e) => setOv({ ...ov, metricValue: e.target.value })}
              placeholder="10X"
              className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-1.5 text-xs font-mono text-cyan-300 focus:border-studio-accent focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(output.variants || []).map((variant) => {
          const selected = project.selectedCover === variant.id;
          return (
            <div
              key={variant.id}
              className={`rounded-2xl border overflow-hidden transition flex flex-col ${
                selected
                  ? 'border-cyan-500 bg-cyan-500/10 shadow-lg shadow-cyan-500/10'
                  : 'border-studio-border-subtle bg-studio-s1'
              }`}
            >
              <div className="aspect-video bg-studio-recessed relative">
                <iframe
                  sandbox="allow-scripts"
                  src={`${variant.url}?t=${encodeURIComponent(project.stages.covers.updatedAt || '')}`}
                  title={variant.label}
                  className="w-full h-full border-0 pointer-events-none"
                />
                <div className="absolute top-2 left-2 flex items-center gap-1.5">
                  <a
                    href={variant.url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg bg-black/70 hover:bg-black text-white"
                    title="معاينة كاملة"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={variant.pngUrl || variant.url}
                    download={variant.pngUrl ? `cover-${variant.id}.png` : `cover-${variant.id}.html`}
                    className="px-2 py-1 rounded-lg bg-black/70 hover:bg-black text-cyan-300 text-[10px] font-bold inline-flex items-center gap-1"
                    title="تحميل الغلاف"
                  >
                    <Download className="w-3 h-3" />
                    <span>{variant.pngUrl ? 'PNG' : 'HTML'}</span>
                  </a>
                </div>
              </div>
              <div className="p-3.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">{variant.label}</span>
                <button
                  onClick={() => onSelectCover(variant.id)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition ${
                    selected
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-studio-s2 hover:bg-slate-800 text-slate-200 border border-studio-border-subtle'
                  }`}
                >
                  {selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>{selected ? 'مختار' : 'اختيار'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {stageStatus === 'completed' && (
        <StageNextStepBar
          nextStageLabel="التصدير النهائي"
          isWaitingApproval={project.status === 'waiting_approval' && project.currentStage === 'covers'}
          onNext={onNextStage}
          onApproveNext={onApproveNext}
          busy={!!actionBusy}
        />
      )}
    </div>
  );
}

export function ExportStageView({ project, onReExport, onUpdateProject }) {
  const output = project.stages.export.output;
  const [format, setFormat] = useState(project.format || 'reels');
  const [fps, setFps] = useState(project.renderSettings?.fps || 24);
  const [burnSubtitles, setBurnSubtitles] = useState(project.renderSettings?.burnSubtitles !== false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setFormat(project.format || 'reels');
    setFps(project.renderSettings?.fps || 24);
    setBurnSubtitles(project.renderSettings?.burnSubtitles !== false);
  }, [project.id, project.format, project.renderSettings]);

  const handleExportWithSettings = async () => {
    setExporting(true);
    try {
      await onUpdateProject?.({
        format,
        renderSettings: {
          ...(project.renderSettings || {}),
          fps,
          burnSubtitles,
        },
      });
      await onReExport?.();
    } finally {
      setExporting(false);
    }
  };

  const isExporting = exporting || (project.status === 'running' && project.currentStage === 'export');

  return (
    <div className="space-y-4">
      {/* Export Control Bar */}
      <div className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-white">مركز التصدير والتسليم النهائي</h4>
            <p className="text-xs text-studio-secondary">
              اضبط صيغة التصدير ومعدل الإطارات والترجمة ثم أصدر النسخ النهائية عبر FFmpeg
            </p>
          </div>
          <button
            onClick={handleExportWithSettings}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent text-xs font-bold transition disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isExporting ? 'جاري التصدير...' : output ? 'إعادة التصدير بالإعدادات' : 'بدء التصدير النهائي'}</span>
          </button>
        </div>

        {isExporting && (
          <StageRunningBanner
            stageLabel="التصدير النهائي"
            agentLabel="وكيل التصدير"
            latestLog={(project.logs || []).slice().reverse().find((l) => l.stage === 'export')}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-studio-border-subtle">
          <div>
            <label className="block text-[11px] text-studio-secondary mb-1.5">صيغ التصدير</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-2 text-xs text-white"
            >
              {FORMAT_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>{f.label} ({f.sub})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-studio-secondary mb-1.5">معدل الإطارات</label>
            <div className="grid grid-cols-2 gap-1.5">
              {FPS_OPTIONS.map((f) => (
                <button
                  type="button"
                  key={f}
                  onClick={() => setFps(f)}
                  className={`py-2 rounded-xl border font-mono text-xs font-bold ${
                    fps === f
                      ? 'bg-cyan-500/15 border-cyan-500 text-cyan-200'
                      : 'bg-studio-recessed border-studio-border-subtle text-studio-secondary'
                  }`}
                >
                  {f} FPS
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-end">
            <label className="w-full flex items-center justify-between p-2.5 rounded-xl bg-studio-recessed border border-studio-border-subtle cursor-pointer">
              <span className="text-xs text-slate-300">حرق الترجمة (Burn-in)</span>
              <input
                type="checkbox"
                checked={burnSubtitles}
                onChange={(e) => setBurnSubtitles(e.target.checked)}
                className="accent-cyan-500 w-4 h-4"
              />
            </label>
          </div>
        </div>
      </div>

      {!output ? (
        <div className="rounded-2xl border border-dashed border-studio-border-subtle bg-studio-s1/60 p-12 text-center text-sm text-studio-secondary">
          اضغط على <strong className="text-cyan-400">بدء التصدير النهائي</strong> ليقوم Remotion + FFmpeg بتصدير النسخ النهائية وحزمة المونتاج (الصوت + اللقطات + الترجمة) في مجلد{' '}
          <code className="text-cyan-400">exports/</code>.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(output.outputs || []).map((item, idx) => (
            <div key={idx} className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Film className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-bold text-white truncate">{item.label}</span>
                </div>
                <a
                  href={item.url}
                  download
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل</span>
                </a>
              </div>
              {item.type === 'video' && (
                <video
                  controls
                  src={`${item.url}?t=${encodeURIComponent(project.stages.export.updatedAt || '')}`}
                  className="w-full max-h-[380px] rounded-xl bg-black border border-studio-border-subtle"
                />
              )}
              {item.type === 'image' && (
                <img
                  src={`${item.url}?t=${encodeURIComponent(project.stages.export.updatedAt || '')}`}
                  alt={item.label}
                  className="w-full max-h-[260px] object-contain rounded-xl bg-black border border-studio-border-subtle"
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Analytics Feedback Loop: 3s retention & completion rate */}
      <div className="rounded-2xl bg-studio-s1 border border-studio-border-subtle p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-200">تسجيل مؤشرات الأداء (لتطوير الكاتب تلقائياً)</h4>
          {project.analytics?.recordedAt && (
            <span className="text-[11px] text-emerald-400">تم الحفظ</span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-studio-secondary mb-1">الاستمرار بعد 3 ثوانٍ (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              defaultValue={project.analytics?.retention3s ?? ''}
              id={`ret3s-${project.id}`}
              placeholder="مثال: 72"
              className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-2 text-xs text-white font-mono focus:border-studio-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-studio-secondary mb-1">نسبة الإكمال (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              defaultValue={project.analytics?.completionRate ?? ''}
              id={`comp-${project.id}`}
              placeholder="مثال: 48"
              className="w-full rounded-xl bg-studio-recessed border border-studio-border-subtle px-3 py-2 text-xs text-white font-mono focus:border-studio-accent focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={async () => {
                const rVal = document.getElementById(`ret3s-${project.id}`)?.value;
                const cVal = document.getElementById(`comp-${project.id}`)?.value;
                const updated = await api.recordAnalytics(project.id, {
                  retention3s: rVal === '' ? null : Number(rVal),
                  completionRate: cVal === '' ? null : Number(cVal),
                });
                onProjectChange(updated);
              }}
              className="w-full py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-bold"
            >
              حفظ المؤشرات للكاتب
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
