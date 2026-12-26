import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Play,
  Pause,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  Sparkles,
  Palette,
  Cpu,
  Trash2,
  RefreshCw,
  FileText,
  Film,
  Clapperboard,
  Captions,
  Image as ImageIcon,
  Rocket,
  Terminal,
  ArrowLeft,
  Sliders,
  FolderOpen,
  Copy,
  Search,
  Layers,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronUp,
  ChevronDown,
  Pencil,
  Check,
} from 'lucide-react';
import { api } from './api';
import NewProjectModal from './components/NewProjectModal';
import BrandSettingsModal from './components/BrandSettingsModal';
import ProjectContentPanel from './components/ProjectContentPanel';
import MediaLibraryPanel from './components/MediaLibraryPanel';
import {
  PlanningStageView,
  MotionStageView,
  MontageStageView,
  CoversStageView,
  ExportStageView,
} from './components/StageViews';

const STAGES = [
  { id: 'planning', label: 'التخطيط والسيناريو', agent: 'وكيل التخطيط', icon: FileText },
  { id: 'director', label: 'المخرج والأصول', agent: 'وكيل الإخراج', icon: Film },
  { id: 'motion', label: 'الموشن جرافيك', agent: 'وكيل الموشن', icon: Clapperboard },
  { id: 'montage', label: 'المونتاج والترجمة', agent: 'وكيل المونتاج', icon: Captions },
  { id: 'covers', label: 'الأغلفة والهوية', agent: 'وكيل الأغلفة', icon: ImageIcon },
  { id: 'export', label: 'التصدير النهائي', agent: 'وكيل التصدير', icon: Rocket },
];

const STATUS_BADGES = {
  draft: { label: 'مسودة', cls: 'bg-slate-800/80 text-slate-300 border-slate-700' },
  running: { label: 'قيد التنفيذ', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  waiting_approval: { label: 'بانتظار موافقتك', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  paused: { label: 'متوقف مؤقتاً', cls: 'bg-slate-700/60 text-slate-300 border-slate-600' },
  completed: { label: 'مكتمل', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  error: { label: 'خطأ', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
};

const SIDEBAR_FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'active', label: 'نشط' },
  { id: 'waiting', label: 'بانتظارك' },
  { id: 'completed', label: 'مكتمل' },
];

export default function App() {
  const [projects, setProjects] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [activeProject, setActiveProject] = useState(null);
  const [workspaceTab, setWorkspaceTab] = useState('pipeline'); // 'pipeline' | 'content' | 'media'
  const [activeStage, setActiveStage] = useState('planning');
  const [assets, setAssets] = useState([]);
  const [globalBrand, setGlobalBrand] = useState(null);
  const [health, setHealth] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [projectQuery, setProjectQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [toast, setToast] = useState(null);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [logsOpen, setLogsOpen] = useState(false);
  const [logFilter, setLogFilter] = useState('all');

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [settingsModal, setSettingsModal] = useState({ open: false, tab: 'brand' });

  const notify = useCallback((message, level = 'info') => {
    setToast({ message, level, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 2900 ? null : prev));
    }, 3000);
  }, []);

  const loadInitial = useCallback(async () => {
    const [projs, assetList, h, brand] = await Promise.all([
      api.getProjects(),
      api.getAssets(),
      api.health().catch(() => null),
      api.getBrand().catch(() => null),
    ]);
    setProjects(projs);
    setAssets(assetList);
    setHealth(h);
    setGlobalBrand(brand);
    if (projs.length > 0 && !activeId) {
      setActiveId(projs[0].id);
      setActiveProject(projs[0]);
      setActiveStage(projs[0].currentStage || 'planning');
    }
  }, [activeId]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (!activeId) {
      setActiveProject(null);
      return;
    }
    api.getProject(activeId).then((p) => {
      setActiveProject(p);
      setActiveStage(p.currentStage || 'planning');
      setEditingTitle(false);
    });
  }, [activeId]);

  useEffect(() => {
    if (!activeProject || activeProject.status !== 'running') return;
    const timer = setInterval(async () => {
      const updated = await api.getProject(activeProject.id);
      setActiveProject(updated);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      if (updated.currentStage) setActiveStage(updated.currentStage);
    }, 1200);
    return () => clearInterval(timer);
  }, [activeProject]);

  const handleCreateProject = async (payload, startImmediately) => {
    const created = await api.createProject(payload);
    setProjects((prev) => [created, ...prev]);
    setActiveId(created.id);
    setActiveProject(created);
    setWorkspaceTab('pipeline');
    setActiveStage('planning');
    notify('تم إنشاء المشروع بنجاح', 'success');
    if (startImmediately) {
      await api.runPipeline(created.id);
      const refreshed = await api.getProject(created.id);
      setActiveProject(refreshed);
    }
  };

  const handleDuplicateProject = async (id, e) => {
    e.stopPropagation();
    const copy = await api.duplicateProject(id);
    setProjects((prev) => [copy, ...prev]);
    setActiveId(copy.id);
    setActiveProject(copy);
    notify('تم نسخ المشروع بنجاح', 'success');
  };

  const handleDeleteProject = async (id, e) => {
    e.stopPropagation();
    await api.deleteProject(id);
    const remaining = projects.filter((p) => p.id !== id);
    setProjects(remaining);
    setConfirmDeleteId(null);
    if (activeId === id) {
      setActiveId(remaining[0]?.id || null);
    }
    notify('تم حذف المشروع', 'info');
  };

  const handleRunAll = async () => {
    if (!activeProject) return;
    try {
      await api.runPipeline(activeProject.id);
      setActiveProject(await api.getProject(activeProject.id));
    } catch (err) {
      notify(err.message || 'تعذر تشغيل خط الإنتاج', 'error');
    }
  };

  const handleRunStage = async (stage, customFeedback = feedback) => {
    if (!activeProject) return;
    try {
      await api.runPipeline(activeProject.id, { stage, feedback: (customFeedback || '').trim() });
      setFeedback('');
      setActiveProject(await api.getProject(activeProject.id));
    } catch (err) {
      notify(err.message || 'تعذر تشغيل المرحلة', 'error');
    }
  };

  const handleApproveNext = async () => {
    if (!activeProject) return;
    try {
      const nextStage = activeProject.currentStage;
      await api.approveStage(activeProject.id, nextStage);
      setActiveProject(await api.getProject(activeProject.id));
    } catch (err) {
      notify(err.message || 'تعذر اعتماد المرحلة', 'error');
    }
  };

  const handlePause = async () => {
    if (!activeProject) return;
    try {
      const updated = await api.pausePipeline(activeProject.id);
      setActiveProject(updated);
    } catch (err) {
      notify(err.message || 'تعذر إيقاف خط الإنتاج', 'error');
    }
  };

  const handleUpdateProject = async (patch) => {
    if (!activeProject) return;
    try {
      const updated = await api.updateProject(activeProject.id, patch);
      setActiveProject(updated);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      notify('تم حفظ إعدادات المشروع', 'success');
      return updated;
    } catch (err) {
      notify(err.message || 'فشل حفظ الإعدادات', 'error');
      throw err;
    }
  };

  const handleSaveInlineTitle = async () => {
    const trimmed = titleDraft.trim();
    setEditingTitle(false);
    if (!trimmed || trimmed === activeProject?.title) return;
    await handleUpdateProject({ title: trimmed });
  };

  const handleToggleProjectAsset = async (assetName) => {
    if (!activeProject) return;
    const current = activeProject.selectedAssets || [];
    const next = current.includes(assetName)
      ? current.filter((a) => a !== assetName)
      : [...current, assetName];
    await handleUpdateProject({ selectedAssets: next });
  };

  const handleSaveStageOutput = async (stage, output) => {
    const updated = await api.updateStageOutput(activeProject.id, stage, output);
    setActiveProject(updated);
    notify('تم حفظ تعديلات المرحلة', 'success');
  };

  const handleSelectCover = async (coverId) => {
    const updated = await api.updateProject(activeProject.id, { selectedCover: coverId });
    setActiveProject(updated);
    notify(`تم اعتماد الغلاف رقم ${coverId}`, 'success');
  };

  const handleClearLogs = async () => {
    if (!activeProject) return;
    const updated = await api.clearLogs(activeProject.id);
    setActiveProject(updated);
    notify('تم مسح سجل النشاط', 'info');
  };

  const filteredProjects = projects.filter((p) => {
    if (projectQuery.trim() && !p.title.toLowerCase().includes(projectQuery.trim().toLowerCase())) {
      return false;
    }
    if (statusFilter === 'active') return p.status === 'running' || p.status === 'paused';
    if (statusFilter === 'waiting') return p.status === 'waiting_approval';
    if (statusFilter === 'completed') return p.status === 'completed';
    return true;
  });

  const badge = activeProject ? STATUS_BADGES[activeProject.status] || STATUS_BADGES.draft : null;
  const activeStageState = activeProject?.stages?.[activeStage];
  const completedStagesCount = activeProject
    ? STAGES.filter((s) => activeProject.stages?.[s.id]?.status === 'completed').length
    : 0;

  const allLogs = (activeProject?.logs || []).slice().reverse();
  const filteredLogs = allLogs.filter((l) => (logFilter === 'all' ? true : l.level === logFilter));
  const latestLog = allLogs[0];
  const errorWarnCount = allLogs.filter((l) => l.level === 'error' || l.level === 'warn').length;

  return (
    <div className="min-h-screen bg-[#06080C] text-slate-100 flex flex-col lg:flex-row">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-14 left-5 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-2xl text-xs font-bold ${
            toast.level === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200'
              : toast.level === 'error'
                ? 'bg-rose-950/95 border-rose-500/40 text-rose-200'
                : 'bg-[#0C1018]/95 border-cyan-500/40 text-cyan-200'
          }`}
        >
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} className="opacity-60 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Left Studio Sidebar */}
      {sidebarOpen && (
        <aside className="w-full lg:w-76 shrink-0 bg-[#0C1018] border-b lg:border-b-0 lg:border-l border-[#1E2738] flex flex-col">
          <div className="px-4 py-3.5 border-b border-[#1E2738] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-slate-950 font-black text-xs shadow-lg shadow-cyan-500/20">
                AS
              </div>
              <div>
                <h1 className="text-sm font-black text-white tracking-tight">Agent Studio</h1>
                <p className="text-[10px] text-slate-400">استوديو الإنتاج المرئي</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                  health?.ffmpeg?.available
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                }`}
                title="حالة FFmpeg"
              >
                {health?.ffmpeg?.available ? 'FFmpeg ✓' : 'FFmpeg ✕'}
              </span>
              <button
                onClick={() => setSidebarOpen(false)}
                className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#131924]"
                title="طي القائمة الجانبية"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-3.5 space-y-2.5">
            <button
              onClick={() => setNewModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-cyan-500/15"
            >
              <Plus className="w-4 h-4" />
              <span>مشروع فيديو جديد</span>
            </button>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={projectQuery}
                onChange={(e) => setProjectQuery(e.target.value)}
                placeholder="بحث في المشاريع..."
                className="w-full rounded-xl bg-[#06080C] border border-[#1E2738] pr-8 pl-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-4 gap-1 bg-[#06080C] p-1 rounded-xl border border-[#1E2738]">
              {SIDEBAR_FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id)}
                  className={`py-1 rounded-lg text-[10px] font-bold transition ${
                    statusFilter === f.id ? 'bg-[#131924] text-cyan-300' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="px-3 flex-1 overflow-y-auto space-y-1.5 pb-4">
            <div className="px-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              المشاريع ({filteredProjects.length})
            </div>
            {filteredProjects.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-slate-500">
                {projects.length === 0 ? 'لا توجد مشاريع بعد. ابدأ بإنشاء أول فيديو!' : 'لا توجد نتائج مطابقة.'}
              </div>
            ) : (
              filteredProjects.map((p) => {
                const isActive = p.id === activeId;
                const st = STATUS_BADGES[p.status] || STATUS_BADGES.draft;
                return (
                  <div
                    key={p.id}
                    onClick={() => setActiveId(p.id)}
                    className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl cursor-pointer border transition ${
                      isActive
                        ? 'bg-cyan-500/12 border-cyan-500/50 text-white'
                        : 'bg-transparent border-transparent hover:bg-[#131924] text-slate-300'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="text-xs font-bold truncate">{p.title}</div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10px] px-1.5 py-0.2 rounded border ${st.cls}`}>{st.label}</span>
                          <span className="text-[10px] text-slate-500 font-mono">{p.targetDuration}s</span>
                        </div>
                        {/* Mini 5-stage progress dots */}
                        <div className="flex items-center gap-1">
                          {STAGES.map((s) => {
                            const sStatus = p.stages?.[s.id]?.status;
                            return (
                              <span
                                key={s.id}
                                className={`w-1.5 h-1.5 rounded-full ${
                                  sStatus === 'completed'
                                    ? 'bg-emerald-400'
                                    : sStatus === 'running'
                                      ? 'bg-cyan-400 animate-pulse'
                                      : sStatus === 'error'
                                        ? 'bg-rose-400'
                                        : 'bg-slate-700'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {confirmDeleteId === p.id ? (
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={(e) => handleDeleteProject(p.id, e)}
                          className="px-2 py-1 rounded bg-rose-500 text-white text-[10px] font-bold"
                        >
                          حذف
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-1 rounded bg-slate-800 text-slate-300 text-[10px]"
                        >
                          لا
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition shrink-0">
                        <button
                          onClick={(e) => handleDuplicateProject(p.id, e)}
                          title="تكرار المشروع"
                          className="p-1 rounded-lg text-slate-500 hover:text-cyan-400 hover:bg-slate-800"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(p.id);
                          }}
                          title="حذف المشروع"
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3.5 border-t border-[#1E2738] space-y-2 bg-[#06080C]/70">
            <button
              onClick={() => setSettingsModal({ open: true, tab: 'brand' })}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#131924] hover:bg-slate-800 border border-[#1E2738] text-xs font-semibold text-slate-200 transition"
            >
              <span className="inline-flex items-center gap-2">
                <Palette className="w-4 h-4 text-cyan-400" />
                هوية البراند العامة
              </span>
            </button>
            <button
              onClick={() => setSettingsModal({ open: true, tab: 'ai' })}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#131924] hover:bg-slate-800 border border-[#1E2738] text-xs font-semibold text-slate-200 transition"
            >
              <span className="inline-flex items-center gap-2">
                <Cpu className="w-4 h-4 text-indigo-400" />
                محرك الوكلاء والصوت
              </span>
            </button>
          </div>
        </aside>
      )}

      {/* Main Studio Workspace */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {!activeProject ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="mb-6 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0C1018] border border-[#1E2738] text-xs text-slate-300"
              >
                <PanelLeftOpen className="w-4 h-4" />
                <span>إظهار المشاريع</span>
              </button>
            )}
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-5">
              <Sparkles className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-black text-white mb-2">مرحباً بك في استوديو الإنتاج المرئي</h2>
            <p className="text-sm text-slate-400 max-w-md mb-6 leading-relaxed">
              أنشئ مشروع فيديو جديد، تحكم في السيناريو والمشاهد والصوت والألوان والترجمة، وأصدر نسخ Reels و YouTube جاهزة للنشر.
            </p>
            <button
              onClick={() => setNewModalOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>إنشاء أول مشروع فيديو</span>
            </button>
          </div>
        ) : (
          <>
            {/* Top Studio Transport Header */}
            <header className="px-5 py-3 border-b border-[#1E2738] bg-[#0C1018] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {!sidebarOpen && (
                  <button
                    onClick={() => setSidebarOpen(true)}
                    className="p-2 rounded-xl bg-[#131924] border border-[#1E2738] text-slate-300 hover:text-white shrink-0"
                    title="إظهار القائمة الجانبية"
                  >
                    <PanelLeftOpen className="w-4 h-4" />
                  </button>
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {editingTitle ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          autoFocus
                          type="text"
                          value={titleDraft}
                          onChange={(e) => setTitleDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveInlineTitle();
                            if (e.key === 'Escape') setEditingTitle(false);
                          }}
                          className="rounded-lg bg-[#06080C] border border-cyan-500 px-2.5 py-1 text-sm font-bold text-white focus:outline-none"
                        />
                        <button
                          onClick={handleSaveInlineTitle}
                          className="p-1.5 rounded-lg bg-cyan-500 text-slate-950"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setTitleDraft(activeProject.title);
                          setEditingTitle(true);
                        }}
                        className="group inline-flex items-center gap-1.5 text-base font-black text-white hover:text-cyan-300 transition truncate"
                        title="اضغط لتعديل العنوان"
                      >
                        <span className="truncate">{activeProject.title}</span>
                        <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-70 shrink-0" />
                      </button>
                    )}

                    {badge && (
                      <span className={`text-[11px] px-2.5 py-0.5 rounded-full border font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    )}
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#131924] border border-[#1E2738] text-slate-300 font-mono">
                      {activeProject.format === 'youtube'
                        ? '16:9'
                        : activeProject.format === 'both'
                          ? '9:16 + 16:9'
                          : '9:16'}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#131924] border border-[#1E2738] text-cyan-300 font-mono">
                      {completedStagesCount}/5
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{activeProject.idea}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => setWorkspaceTab('content')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#131924] hover:bg-slate-800 border border-[#1E2738] text-xs font-semibold text-slate-200 transition"
                >
                  <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="hidden sm:inline">إعدادات المشروع</span>
                </button>

                {activeProject.status === 'waiting_approval' && (
                  <button
                    onClick={handleApproveNext}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>اعتماد والانتقال للتالي</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                )}

                {activeProject.status === 'running' ? (
                  <button
                    onClick={handlePause}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-bold"
                  >
                    <Pause className="w-4 h-4" />
                    <span>إيقاف مؤقت</span>
                  </button>
                ) : (
                  <button
                    onClick={handleRunAll}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-cyan-500/15"
                  >
                    <Play className="w-4 h-4" />
                    <span>تشغيل خط الإنتاج</span>
                  </button>
                )}
              </div>
            </header>

            {/* Studio Mode Switcher Ribbon */}
            <div className="px-5 py-2 border-b border-[#1E2738] bg-[#06080C] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'pipeline', label: 'استوديو الإنتاج (5 مراحل)', icon: Layers },
                  { id: 'content', label: 'المحتوى والإعدادات الكاملة', icon: Sliders },
                  { id: 'media', label: `مكتبة الخامات (${assets.length})`, icon: FolderOpen },
                ].map((t) => {
                  const Icon = t.icon;
                  const active = workspaceTab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setWorkspaceTab(t.id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                        active
                          ? 'bg-[#131924] text-cyan-300 border border-cyan-500/40'
                          : 'text-slate-400 hover:text-white hover:bg-[#0C1018]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="text-[11px] text-slate-500 font-mono hidden sm:flex items-center gap-3">
                <span>{activeProject.ttsVoice}</span>
                <span>•</span>
                <span>{activeProject.approvalMode === 'manual' ? 'مراجعة يدوية' : 'تلقائي'}</span>
              </div>
            </div>

            {/* Scrollable Workspace Body */}
            <div className="flex-1 p-5 space-y-5 overflow-y-auto">
              {workspaceTab === 'content' && (
                <ProjectContentPanel
                  project={activeProject}
                  assets={assets}
                  globalBrand={globalBrand}
                  onSave={handleUpdateProject}
                  onSaveAndRunPlanning={async () => {
                    setWorkspaceTab('pipeline');
                    setActiveStage('planning');
                    await handleRunStage('planning', '');
                  }}
                />
              )}

              {workspaceTab === 'media' && (
                <MediaLibraryPanel
                  assets={assets}
                  onAssetsUpdated={setAssets}
                  activeProject={activeProject}
                  onToggleProjectAsset={handleToggleProjectAsset}
                  onNotify={notify}
                />
              )}

              {workspaceTab === 'pipeline' && (
                <>
                  {/* 5-Stage Interactive Stepper */}
                  <div className="overflow-x-auto pb-1">
                    <div className="grid grid-cols-5 gap-2.5 min-w-[680px]">
                      {STAGES.map((st, idx) => {
                        const stageState = activeProject.stages?.[st.id] || { status: 'pending' };
                        const isSelected = activeStage === st.id;
                        const Icon = st.icon;

                        let statusIcon = <Clock className="w-3.5 h-3.5 text-slate-500" />;
                        if (stageState.status === 'running')
                          statusIcon = <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin" />;
                        else if (stageState.status === 'completed')
                          statusIcon = <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />;
                        else if (stageState.status === 'error')
                          statusIcon = <AlertCircle className="w-3.5 h-3.5 text-rose-400" />;

                        return (
                          <button
                            key={st.id}
                            onClick={() => setActiveStage(st.id)}
                            className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-right transition ${
                              isSelected
                                ? 'bg-cyan-500/12 border-cyan-500 text-white'
                                : 'bg-[#0C1018] border-[#1E2738] text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`p-2 rounded-lg ${
                                  isSelected ? 'bg-cyan-500/20 text-cyan-300' : 'bg-[#131924] text-slate-400'
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[10px] text-slate-400">مرحلة {idx + 1}</div>
                                <div className="text-xs font-bold truncate">{st.label}</div>
                              </div>
                            </div>
                            {statusIcon}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Stage Error Banner */}
                  {activeStageState?.status === 'error' && activeStageState?.error && (
                    <div className="rounded-xl bg-rose-500/10 border border-rose-500/40 px-4 py-3 flex items-center gap-2.5 text-xs text-rose-200">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>حدث خطأ في هذه المرحلة: {activeStageState.error}</span>
                    </div>
                  )}

                  {/* Stage Action & Feedback Bar */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl bg-[#0C1018] border border-[#1E2738] p-3.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-cyan-400">
                        {STAGES.find((s) => s.id === activeStage)?.agent}
                      </span>
                      <span className="text-xs text-slate-600">•</span>
                      <span className="text-xs text-slate-300">
                        {STAGES.find((s) => s.id === activeStage)?.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-1 sm:max-w-lg">
                      <input
                        type="text"
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                        placeholder="أضف توجيه أو تعديل للوكيل قبل إعادة التشغيل (اختياري)..."
                        className="flex-1 rounded-xl bg-[#06080C] border border-[#1E2738] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                      />
                      <button
                        onClick={() => handleRunStage(activeStage)}
                        disabled={activeProject.status === 'running'}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#131924] hover:bg-slate-800 border border-[#1E2738] text-xs font-bold text-white shrink-0 disabled:opacity-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                        <span>تشغيل المرحلة</span>
                      </button>
                    </div>
                  </div>

                  {/* Active Stage View */}
                  {activeStage === 'planning' && (
                    <PlanningStageView project={activeProject} onSaveOutput={handleSaveStageOutput} />
                  )}
                  {activeStage === 'director' && (
                    <div className="space-y-4">
                      {activeProject.stages?.director?.output ? (
                        <>
                          {activeProject.stages.director.output.missing_assets?.length > 0 && (
                            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                              <div className="font-bold mb-1">أصول مفقودة (missing_assets):</div>
                              <ul className="list-disc pr-5 space-y-0.5">
                                {activeProject.stages.director.output.missing_assets.map((m, i) => (
                                  <li key={i}>{m}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(activeProject.stages.director.output.shots || []).map((sh, i) => (
                              <div key={sh.id || i} className="rounded-xl bg-[#0E121B] border border-[#222B3D] p-3 text-xs space-y-1">
                                <div className="flex items-center justify-between font-bold text-white">
                                  <span>لقطة {i + 1}: {sh.title}</span>
                                  <span className="font-mono text-cyan-400">{sh.startSec}s → {sh.endSec}s</span>
                                </div>
                                <div className="text-slate-400">الأصل: <span className="text-slate-200">{sh.assetName || 'قالب نصي مصمم'}</span> ({sh.assetType})</div>
                                {sh.assetReason && <div className="text-[11px] text-slate-500">{sh.assetReason}</div>}
                              </div>
                            ))}
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-slate-400">لم يتم تشغيل مرحلة المخرج البصري بعد.</div>
                      )}
                    </div>
                  )}
                  {activeStage === 'motion' && (
                    <MotionStageView
                      project={activeProject}
                      onUpdateProject={handleUpdateProject}
                      onRegenerateMotion={() => handleRunStage('motion', '')}
                      onNotify={notify}
                    />
                  )}
                  {activeStage === 'montage' && (
                    <MontageStageView
                      project={activeProject}
                      assets={assets}
                      onSaveOutput={handleSaveStageOutput}
                      onUpdateProject={handleUpdateProject}
                      onRegenerateMontage={() => handleRunStage('montage', '')}
                    />
                  )}
                  {activeStage === 'covers' && (
                    <CoversStageView
                      project={activeProject}
                      onSelectCover={handleSelectCover}
                      onUpdateProject={handleUpdateProject}
                      onRegenerateCovers={() => handleRunStage('covers', '')}
                    />
                  )}
                  {activeStage === 'export' && (
                    <ExportStageView
                      project={activeProject}
                      onUpdateProject={handleUpdateProject}
                      onReExport={() => handleRunStage('export', '')}
                    />
                  )}
                </>
              )}
            </div>

            {/* Bottom Collapsible Agent Console Drawer */}
            <div className="border-t border-[#1E2738] bg-[#0C1018] shrink-0">
              <div className="px-4 py-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setLogsOpen((v) => !v)}
                  className="flex items-center gap-2.5 text-xs text-slate-300 hover:text-white min-w-0 flex-1 text-right"
                >
                  <Terminal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="font-bold shrink-0">سجل الوكلاء</span>
                  {errorWarnCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono">
                      {errorWarnCount} تنبيه
                    </span>
                  )}
                  {latestLog && (
                    <span className="text-[11px] font-mono text-slate-400 truncate">
                      — [{latestLog.stage}] {latestLog.message}
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {logsOpen && (
                    <>
                      <div className="hidden sm:flex items-center gap-1 bg-[#06080C] p-0.5 rounded-lg border border-[#1E2738]">
                        {[
                          { id: 'all', label: 'الكل' },
                          { id: 'success', label: 'نجاح' },
                          { id: 'warn', label: 'تحذير' },
                          { id: 'error', label: 'خطأ' },
                        ].map((lf) => (
                          <button
                            key={lf.id}
                            onClick={() => setLogFilter(lf.id)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              logFilter === lf.id ? 'bg-[#131924] text-cyan-300' : 'text-slate-500'
                            }`}
                          >
                            {lf.label}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={handleClearLogs}
                        className="text-[10px] text-slate-400 hover:text-rose-400 px-2 py-1 rounded bg-[#131924]"
                      >
                        مسح
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setLogsOpen((v) => !v)}
                    className="p-1 rounded-lg text-slate-400 hover:text-white"
                  >
                    {logsOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {logsOpen && (
                <div className="px-4 pb-3 pt-1 border-t border-[#1E2738] max-h-44 overflow-y-auto font-mono text-[11px] space-y-1.5 bg-[#06080C]">
                  {filteredLogs.length === 0 ? (
                    <div className="text-slate-500 py-2">لا توجد سجلات مطابقة.</div>
                  ) : (
                    filteredLogs.map((log) => (
                      <div key={log.id} className="flex items-start gap-2.5">
                        <span className="text-slate-500 shrink-0">
                          {new Date(log.time).toLocaleTimeString('en-GB')}
                        </span>
                        <span className="px-1.5 rounded bg-[#0C1018] border border-[#1E2738] text-cyan-300 shrink-0">
                          {log.stage}
                        </span>
                        <span
                          className={
                            log.level === 'error'
                              ? 'text-rose-400'
                              : log.level === 'success'
                                ? 'text-emerald-400'
                                : log.level === 'warn'
                                  ? 'text-amber-300'
                                  : 'text-slate-300'
                          }
                        >
                          {log.message}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      <NewProjectModal
        isOpen={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        assets={assets}
        onAssetsUpdated={setAssets}
        onCreate={handleCreateProject}
      />

      <BrandSettingsModal
        isOpen={settingsModal.open}
        onClose={() => setSettingsModal({ ...settingsModal, open: false })}
        initialTab={settingsModal.tab}
        onSaved={({ brand }) => {
          if (brand) setGlobalBrand(brand);
          notify('تم حفظ الإعدادات العامة بنجاح', 'success');
        }}
      />
    </div>
  );
}
