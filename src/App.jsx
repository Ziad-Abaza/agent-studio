import React, { useState, useEffect, useCallback, useRef } from 'react';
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
  PanelRightClose,
  PanelRightOpen,
  ChevronUp,
  ChevronDown,
  Pencil,
  Check,
  Undo2,
  Redo2,
  HelpCircle,
  Command,
  Wifi,
  WifiOff,
  RotateCcw,
} from 'lucide-react';
import { api } from './api';
import { useProjectHistory } from './hooks/useProjectHistory';
import NewProjectModal from './components/NewProjectModal';
import BrandSettingsModal from './components/BrandSettingsModal';
import ProjectContentPanel from './components/ProjectContentPanel';
import MediaLibraryPanel from './components/MediaLibraryPanel';
import CommandPaletteModal from './components/CommandPaletteModal';
import HelpModal from './components/HelpModal';
import { Modal, Tabs, Button } from './components/ui';
import {
  PlanningStageView,
  DirectorStageView,
  MotionStageView,
  MontageStageView,
  CoversStageView,
  ExportStageView,
} from './components/StageViews';
import { StudioSkeletonLoader, OnboardingChecklist } from './components/StageStateBlocks';

const STAGES = [
  { id: 'planning', label: 'التخطيط والسيناريو', agent: 'وكيل التخطيط', icon: FileText },
  { id: 'director', label: 'المخرج والأصول', agent: 'وكيل الإخراج', icon: Film },
  { id: 'motion', label: 'الموشن جرافيك', agent: 'وكيل الموشن', icon: Clapperboard },
  { id: 'montage', label: 'المونتاج والترجمة', agent: 'وكيل المونتاج', icon: Captions },
  { id: 'covers', label: 'الأغلفة والهوية', agent: 'وكيل الأغلفة', icon: ImageIcon },
  { id: 'export', label: 'التصدير النهائي', agent: 'وكيل التصدير', icon: Rocket },
];

const STATUS_BADGES = {
  draft: { label: 'مسودة', icon: FileText, cls: 'bg-studio-s3 text-studio-secondary border-studio-border' },
  running: { label: 'قيد التنفيذ', icon: Loader2, spin: true, cls: 'bg-sky-500/15 text-sky-200 border-sky-400/40' },
  waiting_approval: { label: 'بانتظار موافقتك', icon: Clock, cls: 'bg-amber-500/15 text-amber-200 border-amber-400/45' },
  paused: { label: 'متوقف مؤقتاً', icon: Pause, cls: 'bg-studio-s3 text-studio-secondary border-studio-border-strong' },
  completed: { label: 'مكتمل', icon: CheckCircle2, cls: 'bg-teal-500/15 text-teal-200 border-teal-400/40' },
  error: { label: 'خطأ', icon: AlertCircle, cls: 'bg-rose-500/15 text-rose-200 border-rose-400/45' },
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

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [logsOpen, setLogsOpen] = useState(false);
  const [logFilter, setLogFilter] = useState('all');
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [contentDirty, setContentDirty] = useState(false);
  const [pendingTabSwitch, setPendingTabSwitch] = useState(null);
  const [actionBusy, setActionBusy] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [onboardingDismissed, setOnboardingDismissed] = useState(() => {
    try {
      return localStorage.getItem('agent-studio-onboarding-dismissed') === '1';
    } catch {
      return false;
    }
  });

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [settingsModal, setSettingsModal] = useState({ open: false, tab: 'brand' });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const searchInputRef = useRef(null);
  const { getStack, pushEntry, popUndo, popRedo } = useProjectHistory();

  const notify = useCallback((message, level = 'info', action = null) => {
    const id = Date.now();
    setToast({ message, level, id, action });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, action ? 5000 : 3000);
  }, []);

  const loadInitial = useCallback(async () => {
    setLoadError('');
    try {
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
    } catch (err) {
      setLoadError(err.message || 'تعذر الاتصال بخادم الاستوديو. تأكد من تشغيل الخادم.');
    } finally {
      setInitialLoading(false);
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
    // Doherty Threshold: optimistic switch from cached list for <16ms response
    const cached = projects.find((p) => p.id === activeId);
    if (cached) {
      setActiveProject((prev) => (prev?.id === activeId ? prev : cached));
      setActiveStage(cached.currentStage || 'planning');
      setEditingTitle(false);
    }
    let cancelled = false;
    api.getProject(activeId)
      .then((p) => {
        if (cancelled) return;
        setActiveProject(p);
        setActiveStage(p.currentStage || 'planning');
        setEditingTitle(false);
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'تعذر تحميل المشروع', 'error');
      });
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  useEffect(() => {
    if (!activeProject || activeProject.status !== 'running') return;
    const timer = setInterval(async () => {
      try {
        const updated = await api.getProject(activeProject.id);
        setActiveProject(updated);
        setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        if (updated.currentStage) setActiveStage(updated.currentStage);
      } catch {
        // Ignore transient polling errors
      }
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
    try {
      const copy = await api.duplicateProject(id);
      setProjects((prev) => [copy, ...prev]);
      setActiveId(copy.id);
      setActiveProject(copy);
      notify('تم نسخ المشروع بنجاح', 'success');
    } catch (err) {
      notify(err.message || 'تعذر نسخ المشروع', 'error');
    }
  };

  const handleDeleteProject = async (id, e) => {
    e.stopPropagation();
    try {
      await api.deleteProject(id);
      const remaining = projects.filter((p) => p.id !== id);
      setProjects(remaining);
      setConfirmDeleteId(null);
      if (activeId === id) {
        setActiveId(remaining[0]?.id || null);
      }
      notify('تم حذف المشروع', 'info');
    } catch (err) {
      notify(err.message || 'تعذر حذف المشروع', 'error');
    }
  };

  const handleRunAll = async () => {
    if (!activeProject || actionBusy) return;
    setActionBusy('runAll');
    try {
      await api.runPipeline(activeProject.id);
      setActiveProject(await api.getProject(activeProject.id));
      notify('بدأ تشغيل خط الإنتاج الكامل', 'info');
    } catch (err) {
      notify(err.message || 'تعذر تشغيل خط الإنتاج', 'error');
    } finally {
      setActionBusy(null);
    }
  };

  const handleRunStage = async (stage, customFeedback = feedback) => {
    if (!activeProject || actionBusy) return;
    setActionBusy('runStage');
    const stageLabel = STAGES.find((s) => s.id === stage)?.label || stage;
    try {
      await api.runPipeline(activeProject.id, { stage, feedback: (customFeedback || '').trim() });
      setFeedback('');
      setActiveProject(await api.getProject(activeProject.id));
      notify(`بدأ تشغيل مرحلة: ${stageLabel}`, 'info');
    } catch (err) {
      notify(err.message || 'تعذر تشغيل المرحلة', 'error');
    } finally {
      setActionBusy(null);
    }
  };

  const handleApproveNext = async () => {
    if (!activeProject || actionBusy) return;
    setActionBusy('approve');
    try {
      const nextStage = activeProject.currentStage;
      await api.approveStage(activeProject.id, nextStage);
      const refreshed = await api.getProject(activeProject.id);
      setActiveProject(refreshed);
      if (refreshed.currentStage) setActiveStage(refreshed.currentStage);
      notify('تم اعتماد المرحلة والانتقال للخطوة التالية', 'success');
    } catch (err) {
      notify(err.message || 'تعذر اعتماد المرحلة', 'error');
    } finally {
      setActionBusy(null);
    }
  };

  const handlePause = async () => {
    if (!activeProject || actionBusy) return;
    setActionBusy('pause');
    try {
      const updated = await api.pausePipeline(activeProject.id);
      setActiveProject(updated);
      notify('تم إيقاف خط الإنتاج مؤقتاً', 'info');
    } catch (err) {
      notify(err.message || 'تعذر إيقاف خط الإنتاج', 'error');
    } finally {
      setActionBusy(null);
    }
  };

  const switchWorkspaceTab = useCallback(
    (nextTab) => {
      if (workspaceTab === 'content' && nextTab !== 'content' && contentDirty) {
        setPendingTabSwitch(nextTab);
        return;
      }
      setWorkspaceTab(nextTab);
    },
    [workspaceTab, contentDirty]
  );

  const applyHistorySnapshot = useCallback(async (projectId, entry, direction) => {
    const payload = direction === 'undo' ? entry.before : entry.after;
    let updated;
    if (entry.type === 'stageOutput') {
      updated = await api.updateStageOutput(projectId, entry.stage, payload);
    } else {
      updated = await api.updateProject(projectId, payload);
    }
    setActiveProject(updated);
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    return updated;
  }, []);

  const handleUndo = useCallback(async () => {
    if (!activeProject) return;
    const entry = popUndo(activeProject.id);
    if (!entry) return;
    try {
      await applyHistorySnapshot(activeProject.id, entry, 'undo');
      notify(`تم التراجع عن: ${entry.label}`, 'info');
    } catch (err) {
      notify(err.message || 'تعذر التراجع عن التعديل', 'error');
    }
  }, [activeProject, popUndo, applyHistorySnapshot, notify]);

  const handleRedo = useCallback(async () => {
    if (!activeProject) return;
    const entry = popRedo(activeProject.id);
    if (!entry) return;
    try {
      await applyHistorySnapshot(activeProject.id, entry, 'redo');
      notify(`تمت إعادة: ${entry.label}`, 'info');
    } catch (err) {
      notify(err.message || 'تعذر إعادة التعديل', 'error');
    }
  }, [activeProject, popRedo, applyHistorySnapshot, notify]);

  const handleUpdateProject = async (patch, historyLabel = 'تحديث إعدادات المشروع') => {
    if (!activeProject) return;
    try {
      const before = {};
      for (const key of Object.keys(patch)) {
        before[key] = activeProject[key];
      }
      const updated = await api.updateProject(activeProject.id, patch);
      pushEntry(activeProject.id, {
        type: 'projectPatch',
        label: historyLabel,
        before,
        after: patch,
      });
      setActiveProject(updated);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      notify('تم حفظ إعدادات المشروع', 'success', {
        label: 'تراجع',
        onClick: handleUndo,
      });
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
    await handleUpdateProject({ title: trimmed }, 'تعديل عنوان المشروع');
  };

  const handleToggleProjectAsset = async (assetName) => {
    if (!activeProject) return;
    const current = activeProject.selectedAssets || [];
    const next = current.includes(assetName)
      ? current.filter((a) => a !== assetName)
      : [...current, assetName];
    await handleUpdateProject({ selectedAssets: next }, 'تعديل خامات المشروع');
  };

  const handleSaveStageOutput = async (stage, output) => {
    const prevOutput = activeProject?.stages?.[stage]?.output;
    const updated = await api.updateStageOutput(activeProject.id, stage, output);
    pushEntry(activeProject.id, {
      type: 'stageOutput',
      stage,
      label: `تعديل مخرجات ${STAGES.find((s) => s.id === stage)?.label || stage}`,
      before: prevOutput,
      after: output,
    });
    setActiveProject(updated);
    notify('تم حفظ تعديلات المرحلة', 'success', {
      label: 'تراجع',
      onClick: handleUndo,
    });
  };

  const handleSelectCover = async (coverId) => {
    const prevCover = activeProject?.selectedCover;
    const updated = await api.updateProject(activeProject.id, { selectedCover: coverId });
    pushEntry(activeProject.id, {
      type: 'projectPatch',
      label: `اختيار الغلاف رقم ${coverId}`,
      before: { selectedCover: prevCover },
      after: { selectedCover: coverId },
    });
    setActiveProject(updated);
    notify(`تم اعتماد الغلاف رقم ${coverId}`, 'success', {
      label: 'تراجع',
      onClick: handleUndo,
    });
  };

  const handleClearLogs = async () => {
    if (!activeProject) return;
    const updated = await api.clearLogs(activeProject.id);
    setActiveProject(updated);
    setConfirmClearLogs(false);
    notify('تم مسح سجل النشاط', 'info');
  };

  // Global keyboard shortcuts (Flexibility & Efficiency)
  useEffect(() => {
    const isTypingTarget = (el) => {
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const onKeyDown = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const typing = isTypingTarget(document.activeElement);

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
        return;
      }

      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
        return;
      }

      if (mod && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setLogsOpen((v) => !v);
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNewModalOpen(true);
        return;
      }

      if (!typing && mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if (!typing && mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (typing) return;

      if (e.key === '?') {
        e.preventDefault();
        setHelpOpen((v) => !v);
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        setSidebarOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 20);
        return;
      }

      if (activeProject && ['1', '2', '3', '4', '5', '6'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (STAGES[idx]) {
          setWorkspaceTab('pipeline');
          setActiveStage(STAGES[idx].id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProject, handleUndo, handleRedo]);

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

  const historyStack = activeProject ? getStack(activeProject.id) : { past: [], future: [] };
  const canUndo = historyStack.past.length > 0;
  const canRedo = historyStack.future.length > 0;
  const lastUndoLabel = canUndo ? historyStack.past[historyStack.past.length - 1].label : '';
  const nextRedoLabel = canRedo ? historyStack.future[0].label : '';

  const allLogs = (activeProject?.logs || []).slice().reverse();
  const filteredLogs = allLogs.filter((l) => (logFilter === 'all' ? true : l.level === logFilter));
  const latestLog = allLogs[0];
  const errorWarnCount = allLogs.filter((l) => l.level === 'error' || l.level === 'warn').length;

  return (
    <div className="min-h-screen bg-studio-canvas text-studio-primary flex flex-col lg:flex-row">
      {/* WCAG 2.2 SC 2.4.1: Skip Navigation Link */}
      <a href="#main-content" className="skip-link">
        تخطي إلى المحتوى الرئيسي
      </a>

      {/* Toast Notification with semantic icon + optional Undo action */}
      {toast && (
        <div
          role={toast.level === 'error' ? 'alert' : 'status'}
          aria-live={toast.level === 'error' ? 'assertive' : 'polite'}
          className={`fixed bottom-14 end-5 z-[60] flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-2xl text-xs font-bold backdrop-blur-md ${
            toast.level === 'success'
              ? 'bg-teal-950/95 border-teal-400/45 text-teal-100'
              : toast.level === 'error'
                ? 'bg-rose-950/95 border-rose-400/45 text-rose-100'
                : 'bg-studio-s3/95 border-sky-400/45 text-sky-100'
          }`}
        >
          {toast.level === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-teal-300 shrink-0" aria-hidden="true" />
          ) : toast.level === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action.onClick?.();
                setToast(null);
              }}
              className="px-2 py-0.5 min-h-[24px] rounded-md bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold transition"
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            className="min-w-[24px] min-h-[24px] inline-flex items-center justify-center text-studio-secondary hover:text-white transition"
            title="إغلاق"
            aria-label="إغلاق الإشعار"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Studio Sidebar (Slide-over drawer on mobile/tablet, collapsible rail on lg+) */}
      {sidebarOpen && (
        <aside
          aria-label="قائمة المشاريع وإعدادات الاستوديو"
          className="fixed inset-y-0 start-0 z-40 w-80 max-w-[88vw] lg:static lg:w-76 shrink-0 bg-studio-s1 border-e border-studio-border-subtle flex flex-col shadow-2xl lg:shadow-none"
        >
          <div className="px-4 py-3.5 border-b border-studio-border-subtle flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.svg"
                alt="Agent Studio"
                width="32"
                height="32"
                className="w-8 h-8 rounded-xl shrink-0 shadow-lg shadow-black/40"
              />
              <div>
                <h1 className="text-sm font-black text-studio-primary tracking-tight">Agent Studio</h1>
                <p className="text-[10px] text-studio-muted">استوديو الإنتاج المرئي</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                  health
                    ? 'bg-teal-500/15 text-teal-200 border-teal-400/35'
                    : 'bg-rose-500/15 text-rose-200 border-rose-400/35'
                }`}
                title={health ? 'متصل بخادم الإنتاج' : 'الخادم غير متصل'}
              >
                {health ? <Wifi className="w-3 h-3" aria-hidden="true" /> : <WifiOff className="w-3 h-3" aria-hidden="true" />}
                <span>{health?.ffmpeg?.available ? 'جاهز' : 'محدود'}</span>
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-studio-muted hover:text-studio-primary hover:bg-studio-s2 transition"
                title="طي القائمة الجانبية (Ctrl+B)"
                aria-label="طي القائمة الجانبية"
              >
                <PanelRightClose className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="p-3.5 space-y-2.5">
            <Button
              variant="primary"
              size="md"
              icon={Plus}
              onClick={() => setNewModalOpen(true)}
              title="إنشاء مشروع جديد (Alt+N)"
              className="w-full"
            >
              مشروع فيديو جديد
            </Button>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-studio-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="search"
                dir="auto"
                aria-label="بحث في المشاريع"
                value={projectQuery}
                onChange={(e) => setProjectQuery(e.target.value)}
                placeholder="بحث في المشاريع... ( / )"
                className="w-full rounded-xl bg-studio-recessed border border-studio-border ps-8 pe-8 py-2 text-xs text-studio-primary placeholder:text-studio-muted focus:border-studio-accent focus:outline-none"
              />
              {projectQuery && (
                <button
                  type="button"
                  onClick={() => setProjectQuery('')}
                  aria-label="مسح البحث"
                  className="absolute end-2 top-1/2 -translate-y-1/2 min-w-[24px] min-h-[24px] inline-flex items-center justify-center rounded-md text-studio-muted hover:text-studio-primary hover:bg-studio-s2 transition"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>

            <Tabs
              idPrefix="sidebar-filter"
              variant="segmented"
              ariaLabel="تصفية المشاريع حسب الحالة"
              activeId={statusFilter}
              onChange={setStatusFilter}
              tabs={SIDEBAR_FILTERS}
            />
          </div>

          <div className="px-3 flex-1 overflow-y-auto space-y-1.5 pb-4">
            <div className="px-2 text-[10px] font-bold text-studio-muted uppercase tracking-wider mb-1">
              المشاريع ({filteredProjects.length})
            </div>
            {filteredProjects.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-studio-muted space-y-2.5">
                <div>
                  {projects.length === 0 ? 'لا توجد مشاريع بعد. ابدأ بإنشاء أول فيديو!' : 'لا توجد نتائج مطابقة.'}
                </div>
                {projects.length > 0 && (projectQuery.trim() || statusFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setProjectQuery('');
                      setStatusFilter('all');
                    }}
                    className="px-3 py-1.5 min-h-[30px] rounded-lg bg-studio-s2 hover:bg-studio-s3 border border-studio-border text-[11px] font-semibold text-cyan-300 transition"
                  >
                    مسح الفلاتر
                  </button>
                )}
              </div>
            ) : (
              <ul className="space-y-1.5" aria-label="قائمة المشاريع">
                {filteredProjects.map((p) => {
                  const isActive = p.id === activeId;
                  const st = STATUS_BADGES[p.status] || STATUS_BADGES.draft;
                  const StIcon = st.icon;
                  return (
                    <li
                      key={p.id}
                      className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl border transition ${
                        isActive
                          ? 'bg-studio-s2 border-cyan-400/55 text-studio-primary shadow-sm'
                          : 'bg-transparent border-transparent hover:bg-studio-s2/70 text-studio-secondary'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveId(p.id);
                          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                            setSidebarOpen(false);
                          }
                        }}
                        aria-current={isActive ? 'page' : undefined}
                        className="min-w-0 flex-1 space-y-1.5 text-start rounded-lg focus-visible:outline-2"
                      >
                        <div className="text-xs font-bold truncate" dir="auto">{p.title}</div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border font-semibold ${st.cls}`}>
                              <StIcon className={`w-2.5 h-2.5 shrink-0 ${st.spin ? 'animate-spin' : ''}`} aria-hidden="true" />
                              <span>{st.label}</span>
                            </span>
                            <bdi dir="ltr" className="text-[10px] text-studio-muted font-mono">{p.targetDuration}s</bdi>
                          </div>
                          {/* CVD-safe multi-shape 6-stage progress indicators */}
                          <div className="flex items-center gap-1.5" aria-label="تقدم المراحل">
                            {STAGES.map((s) => {
                              const sStatus = p.stages?.[s.id]?.status;
                              const dotCls =
                                sStatus === 'completed'
                                  ? 'stage-dot-completed'
                                  : sStatus === 'running'
                                    ? 'stage-dot-running animate-pulse'
                                    : sStatus === 'error'
                                      ? 'stage-dot-error'
                                      : 'stage-dot-pending';
                              const statusLabel =
                                sStatus === 'completed'
                                  ? 'مكتمل'
                                  : sStatus === 'running'
                                    ? 'جاري'
                                    : sStatus === 'error'
                                      ? 'خطأ'
                                      : 'قيد الانتظار';
                              return (
                                <span
                                  key={s.id}
                                  title={`${s.label}: ${statusLabel}`}
                                  className={dotCls}
                                />
                              );
                            })}
                          </div>
                        </div>
                      </button>

                      {confirmDeleteId === p.id ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => handleDeleteProject(p.id, e)}
                            className="px-2 py-1 min-h-[26px] rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold transition"
                          >
                            حذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 min-h-[26px] rounded bg-studio-s3 text-studio-secondary text-[10px]"
                          >
                            لا
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-0.5 opacity-80 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 transition shrink-0">
                          <button
                            type="button"
                            onClick={(e) => handleDuplicateProject(p.id, e)}
                            title="تكرار المشروع"
                            aria-label={`تكرار مشروع ${p.title}`}
                            className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded-lg text-studio-muted hover:text-cyan-300 hover:bg-studio-s3 transition"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(p.id);
                            }}
                            title="حذف المشروع"
                            aria-label={`حذف مشروع ${p.title}`}
                            className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded-lg text-studio-muted hover:text-rose-300 hover:bg-studio-s3 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="p-3.5 border-t border-studio-border-subtle space-y-2 bg-studio-recessed/70">
            <button
              type="button"
              onClick={() => setSettingsModal({ open: true, tab: 'brand' })}
              className="w-full min-h-[38px] flex items-center justify-between px-3 py-2 rounded-xl bg-studio-s2 hover:bg-studio-s3 border border-studio-border text-xs font-semibold text-studio-primary transition"
            >
              <span className="inline-flex items-center gap-2">
                <Palette className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                هوية البراند العامة
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsModal({ open: true, tab: 'ai' })}
              className="w-full min-h-[38px] flex items-center justify-between px-3 py-2 rounded-xl bg-studio-s2 hover:bg-studio-s3 border border-studio-border text-xs font-semibold text-studio-primary transition"
            >
              <span className="inline-flex items-center gap-2">
                <Cpu className="w-4 h-4 text-sky-300" aria-hidden="true" />
                محرك الوكلاء والصوت
              </span>
            </button>
          </div>
        </aside>
      )}

      {/* Main Studio Workspace */}
      <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col min-w-0 min-h-screen lg:h-screen lg:overflow-hidden focus:outline-none">
        {loadError && (
          <div className="px-5 py-2.5 bg-rose-500/15 border-b border-rose-400/45 flex items-center justify-between gap-3 text-xs text-rose-100 shrink-0">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              onClick={loadInitial}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold transition shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        )}
        {initialLoading && !activeProject ? (
          <StudioSkeletonLoader />
        ) : !activeProject ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="mb-6 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-studio-s1 border border-studio-border text-xs font-semibold text-studio-secondary hover:text-studio-primary transition"
              >
                <PanelRightOpen className="w-4 h-4" />
                <span>إظهار المشاريع</span>
              </button>
            )}
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/12 border border-cyan-400/35 flex items-center justify-center text-cyan-300 mb-5">
              <Sparkles className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-black text-studio-primary mb-2">مرحباً بك في استوديو الإنتاج المرئي</h2>
            <p className="text-sm text-studio-secondary max-w-md mb-6 leading-relaxed">
              أنشئ مشروع فيديو جديد، تحكم في السيناريو والمشاهد والصوت والألوان والترجمة، وأصدر نسخ Reels و YouTube جاهزة للنشر.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => setNewModalOpen(true)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent font-bold text-sm transition shadow-lg shadow-cyan-500/15"
              >
                <Plus className="w-4 h-4" />
                <span>إنشاء أول مشروع فيديو</span>
              </button>
              <button
                onClick={() => setHelpOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-studio-s2 hover:bg-studio-s3 border border-studio-border text-studio-primary font-bold text-sm transition"
              >
                <HelpCircle className="w-4 h-4 text-cyan-300" />
                <span>دليل الاستخدام</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Top Studio Transport Header (Level 1 Surface) */}
            <header className="px-5 py-3 border-b border-studio-border-subtle bg-studio-s1 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {!sidebarOpen && (
                  <button
                    onClick={() => setSidebarOpen(true)}
                    className="p-2.5 rounded-xl bg-studio-s2 border border-studio-border text-studio-secondary hover:text-studio-primary shrink-0 transition"
                    title="إظهار القائمة الجانبية (Ctrl+B)"
                    aria-label="إظهار القائمة الجانبية"
                  >
                    <PanelRightOpen className="w-4 h-4" />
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
                          className="rounded-lg bg-studio-recessed border border-studio-accent px-2.5 py-1 text-sm font-bold text-studio-primary focus:outline-none"
                        />
                        <button
                          onClick={handleSaveInlineTitle}
                          aria-label="حفظ العنوان"
                          className="p-1.5 rounded-lg bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent transition"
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
                        className="group inline-flex items-center gap-1.5 text-base font-black text-studio-primary hover:text-cyan-300 hover:underline decoration-dashed underline-offset-4 transition truncate cursor-pointer"
                        title="اضغط لتعديل عنوان المشروع"
                      >
                        <span className="truncate">{activeProject.title}</span>
                        <Pencil className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 text-cyan-300 shrink-0 transition" />
                      </button>
                    )}

                    {badge && (() => {
                      const BadgeIcon = badge.icon;
                      return (
                        <span className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full border font-bold ${badge.cls}`}>
                          <BadgeIcon className={`w-3 h-3 shrink-0 ${badge.spin ? 'animate-spin' : ''}`} />
                          <span>{badge.label}</span>
                        </span>
                      );
                    })()}
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-studio-s2 border border-studio-border text-studio-secondary font-mono">
                      <bdi dir="ltr">
                        {activeProject.format === 'youtube'
                          ? '16:9'
                          : activeProject.format === 'both'
                            ? '9:16 + 16:9'
                            : '9:16'}
                      </bdi>
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-studio-s2 border border-studio-border text-cyan-300 font-mono">
                      <bdi dir="ltr">{completedStagesCount}/{STAGES.length}</bdi>
                    </span>
                  </div>
                  <p className="text-[11px] text-studio-muted mt-0.5 line-clamp-1">{activeProject.idea}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Undo / Redo Controls */}
                <div className="inline-flex items-center rounded-xl bg-studio-s2 border border-studio-border p-0.5">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={!canUndo}
                    title={canUndo ? `تراجع: ${lastUndoLabel} (Ctrl+Z)` : 'لا توجد تعديلات للتراجع (Ctrl+Z)'}
                    aria-label="تراجع"
                    className="p-2 rounded-lg text-studio-secondary hover:text-studio-primary hover:bg-studio-s3 disabled:opacity-35 disabled:hover:bg-transparent transition"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={!canRedo}
                    title={canRedo ? `إعادة: ${nextRedoLabel} (Ctrl+Y)` : 'لا توجد تعديلات للإعادة (Ctrl+Y)'}
                    aria-label="إعادة"
                    className="p-2 rounded-lg text-studio-secondary hover:text-studio-primary hover:bg-studio-s3 disabled:opacity-35 disabled:hover:bg-transparent transition"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Quick Command Palette & Help */}
                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(true)}
                  title="لوحة الأوامر السريعة (Ctrl+K)"
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-studio-s2 hover:bg-studio-s3 border border-studio-border text-[11px] text-studio-secondary transition min-h-[38px]"
                >
                  <Command className="w-3.5 h-3.5 text-cyan-300" />
                  <kbd className="font-mono text-[10px] text-studio-muted">Ctrl+K</kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setHelpOpen(true)}
                  title="دليل الاستخدام والاختصارات (?)"
                  aria-label="دليل الاستخدام"
                  className="p-2.5 rounded-xl bg-studio-s2 hover:bg-studio-s3 border border-studio-border text-studio-secondary hover:text-cyan-300 transition"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>

                {activeProject.status === 'waiting_approval' && (
                  <button
                    onClick={handleApproveNext}
                    disabled={!!actionBusy}
                    className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-xl bg-amber-400 hover:bg-amber-300 text-studio-on-accent text-xs font-bold transition disabled:opacity-60 shadow-lg shadow-amber-500/15"
                  >
                    {actionBusy === 'approve' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>اعتماد والانتقال للتالي</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                )}

                {activeProject.status === 'running' ? (
                  <button
                    onClick={handlePause}
                    disabled={!!actionBusy}
                    className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/45 text-rose-200 text-xs font-bold transition disabled:opacity-60"
                  >
                    {actionBusy === 'pause' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Pause className="w-4 h-4" />
                    )}
                    <span>إيقاف مؤقت</span>
                  </button>
                ) : (
                  <button
                    onClick={handleRunAll}
                    disabled={!!actionBusy}
                    className="inline-flex items-center gap-2 px-5 py-2 min-h-[38px] rounded-xl bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent text-xs font-bold transition shadow-lg shadow-cyan-500/15 disabled:opacity-60"
                  >
                    {actionBusy === 'runAll' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Play className="w-4 h-4" />
                    )}
                    <span>تشغيل خط الإنتاج</span>
                  </button>
                )}
              </div>
            </header>

            {/* Live Pipeline Progress Bar (Visibility of System Status) */}
            <div className="h-1 w-full bg-studio-s2 overflow-hidden shrink-0">
              <div
                className={`h-full transition-all duration-500 ${
                  activeProject.status === 'running'
                    ? 'bg-sky-400 animate-pulse'
                    : activeProject.status === 'error'
                      ? 'bg-rose-400'
                      : 'bg-teal-400'
                }`}
                style={{ width: `${Math.round((completedStagesCount / STAGES.length) * 100)}%` }}
              />
            </div>

            {/* Studio Mode Switcher Ribbon */}
            <div className="px-4 sm:px-5 py-2 border-b border-studio-border-subtle bg-studio-canvas flex flex-wrap items-center justify-between gap-3 shrink-0">
              <Tabs
                idPrefix="workspace"
                variant="pill"
                ariaLabel="أقسام مساحة العمل"
                activeId={workspaceTab}
                onChange={switchWorkspaceTab}
                tabs={[
                  { id: 'pipeline', label: `استوديو الإنتاج (${STAGES.length} مراحل)`, icon: Layers },
                  { id: 'content', label: 'المحتوى والإعدادات الكاملة', icon: Sliders, badge: contentDirty ? '•' : null },
                  { id: 'media', label: `مكتبة الخامات (${assets.length})`, icon: FolderOpen },
                ]}
              />

              <div className="text-[11px] text-studio-muted font-mono hidden sm:flex items-center gap-3">
                <bdi dir="ltr">{activeProject.ttsVoice}</bdi>
                <span>•</span>
                <span>{activeProject.approvalMode === 'manual' ? 'مراجعة يدوية' : 'تلقائي'}</span>
              </div>
            </div>

            {/* Scrollable Workspace Body */}
            <div
              id={`workspace-panel-${workspaceTab}`}
              role="tabpanel"
              aria-labelledby={`workspace-tab-${workspaceTab}`}
              className="flex-1 p-4 sm:p-5 space-y-5 overflow-y-auto"
            >
              {!onboardingDismissed && (
                <OnboardingChecklist
                  hasProject={projects.length > 0}
                  hasBrandConfigured={Boolean(globalBrand?.channelName)}
                  hasPlanningDone={activeProject.stages?.planning?.status === 'completed'}
                  hasExportDone={activeProject.stages?.export?.status === 'completed'}
                  onNewProject={() => setNewModalOpen(true)}
                  onOpenBrand={() => setSettingsModal({ open: true, tab: 'brand' })}
                  onRunPlanning={() => {
                    setWorkspaceTab('pipeline');
                    setActiveStage('planning');
                    handleRunStage('planning', '');
                  }}
                  onGoToExport={() => {
                    setWorkspaceTab('pipeline');
                    setActiveStage('export');
                  }}
                  onDismiss={() => {
                    setOnboardingDismissed(true);
                    try {
                      localStorage.setItem('agent-studio-onboarding-dismissed', '1');
                    } catch {}
                  }}
                />
              )}

              {workspaceTab === 'content' && (
                <ProjectContentPanel
                  project={activeProject}
                  assets={assets}
                  globalBrand={globalBrand}
                  onSave={(form) => handleUpdateProject(form, 'تحديث المحتوى والإعدادات')}
                  onDirtyChange={setContentDirty}
                  onSaveAndRunPlanning={async () => {
                    setContentDirty(false);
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
                  {/* 6-Stage Interactive Stepper */}
                  <nav aria-label="مراحل خط الإنتاج" className="overflow-x-auto pb-1">
                    <div className="grid grid-cols-6 gap-2.5 min-w-[780px]">
                      {STAGES.map((st, idx) => {
                        const stageState = activeProject.stages?.[st.id] || { status: 'pending' };
                        const isSelected = activeStage === st.id;
                        const Icon = st.icon;

                        let statusIcon = <Clock className="w-3.5 h-3.5 text-studio-muted shrink-0" aria-label="قيد الانتظار" />;
                        if (stageState.status === 'running')
                          statusIcon = <Loader2 className="w-3.5 h-3.5 text-sky-300 animate-spin shrink-0" aria-label="قيد التنفيذ" />;
                        else if (stageState.status === 'completed')
                          statusIcon = <CheckCircle2 className="w-3.5 h-3.5 text-teal-300 shrink-0" aria-label="مكتمل" />;
                        else if (stageState.status === 'error')
                          statusIcon = <AlertCircle className="w-3.5 h-3.5 text-rose-300 shrink-0" aria-label="خطأ" />;

                        return (
                          <button
                            key={st.id}
                            type="button"
                            aria-current={isSelected ? 'step' : undefined}
                            onClick={() => setActiveStage(st.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'ArrowLeft') {
                                e.preventDefault();
                                const next = STAGES[(idx + 1) % STAGES.length];
                                setActiveStage(next.id);
                              } else if (e.key === 'ArrowRight') {
                                e.preventDefault();
                                const prev = STAGES[(idx - 1 + STAGES.length) % STAGES.length];
                                setActiveStage(prev.id);
                              } else if (e.key === 'Home') {
                                e.preventDefault();
                                setActiveStage(STAGES[0].id);
                              } else if (e.key === 'End') {
                                e.preventDefault();
                                setActiveStage(STAGES[STAGES.length - 1].id);
                              }
                            }}
                            className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-start transition ${
                              isSelected
                                ? 'studio-elev-3 border-cyan-400 text-studio-primary'
                                : 'studio-elev-1 border-studio-border-subtle text-studio-secondary hover:border-studio-border-strong hover:bg-studio-s2'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`p-2 rounded-lg ${
                                  isSelected ? 'bg-cyan-400/15 text-cyan-300' : 'bg-studio-s2 text-studio-muted'
                                }`}
                              >
                                <Icon className="w-4 h-4" aria-hidden="true" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[10px] text-studio-muted">مرحلة {idx + 1}</div>
                                <div className="text-xs font-bold truncate">{st.label}</div>
                              </div>
                            </div>
                            {statusIcon}
                          </button>
                        );
                      })}
                    </div>
                  </nav>

                  {/* Tesler's Law + Fitts's Law: Contextual Next-Step Banner when waiting approval */}
                  {activeProject.status === 'waiting_approval' && (() => {
                    const nextStageObj = STAGES.find((s) => s.id === activeProject.currentStage);
                    return (
                      <div className="rounded-2xl bg-amber-500/10 border border-amber-400/45 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-xs text-amber-100">
                          <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                          <span>
                            {nextStageObj
                              ? `المرحلة الحالية جاهزة للمراجعة — اعتمدها للانتقال مباشرة إلى «${nextStageObj.label}»`
                              : 'المشروع جاهز للاعتماد النهائي.'}
                          </span>
                        </div>
                        <button
                          onClick={handleApproveNext}
                          disabled={!!actionBusy}
                          className="inline-flex items-center gap-2 px-4 py-2 min-h-[36px] rounded-xl bg-amber-400 hover:bg-amber-300 text-studio-on-accent text-xs font-bold transition disabled:opacity-60 shrink-0"
                        >
                          {actionBusy === 'approve' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>{nextStageObj ? `اعتماد والانتقال إلى ${nextStageObj.label}` : 'اعتماد المرحلة'}</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })()}

                  {/* Stage Error Banner with Recovery Actions */}
                  {activeStageState?.status === 'error' && activeStageState?.error && (
                    <div className="rounded-xl bg-rose-500/10 border border-rose-400/45 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-100">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                        <span>حدث خطأ في هذه المرحلة: {activeStageState.error}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleRunStage(activeStage)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold transition"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>إعادة المحاولة</span>
                        </button>
                        <button
                          onClick={() => {
                            setLogFilter('error');
                            setLogsOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-studio-s2 hover:bg-studio-s3 border border-studio-border text-studio-primary font-semibold transition"
                        >
                          عرض سجل الأخطاء
                        </button>
                        <button
                          onClick={() => setSettingsModal({ open: true, tab: 'ai' })}
                          className="px-3 py-1.5 rounded-lg bg-studio-s2 hover:bg-studio-s3 border border-studio-border text-studio-primary font-semibold transition"
                        >
                          فحص الإعدادات
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Stage Action & Feedback Bar (Level 2 Elevated Surface) */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl studio-elev-2 border p-3.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-cyan-300">
                        {STAGES.find((s) => s.id === activeStage)?.agent}
                      </span>
                      <span className="text-xs text-studio-muted">•</span>
                      <span className="text-xs text-studio-secondary">
                        {STAGES.find((s) => s.id === activeStage)?.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-1 sm:max-w-lg">
                      <input
                        type="text"
                        dir="auto"
                        aria-label="توجيه أو تعديل للوكيل"
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                        placeholder="أضف توجيه أو تعديل للوكيل قبل إعادة التشغيل (اختياري)..."
                        className="flex-1 rounded-xl bg-studio-recessed border border-studio-border px-3 py-1.5 text-xs text-studio-primary placeholder:text-studio-muted focus:border-studio-accent focus:outline-none"
                      />
                      <button
                        onClick={() => handleRunStage(activeStage)}
                        disabled={activeProject.status === 'running' || !!actionBusy}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[36px] rounded-xl bg-studio-s3 hover:bg-studio-s4 border border-studio-border-strong text-xs font-bold text-studio-primary shrink-0 disabled:opacity-50 transition"
                      >
                        {actionBusy === 'runStage' ? (
                          <Loader2 className="w-3.5 h-3.5 text-cyan-300 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5 text-cyan-300" />
                        )}
                        <span>{actionBusy === 'runStage' ? 'جاري التشغيل...' : 'تشغيل المرحلة'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Active Stage View */}
                  {activeStage === 'planning' && (
                    <PlanningStageView
                      project={activeProject}
                      onSaveOutput={handleSaveStageOutput}
                      onRunStage={() => handleRunStage('planning', '')}
                      onNextStage={() => setActiveStage('director')}
                      onApproveNext={handleApproveNext}
                      actionBusy={actionBusy}
                    />
                  )}
                  {activeStage === 'director' && (
                    <DirectorStageView
                      project={activeProject}
                      onRunStage={() => handleRunStage('director', '')}
                      onNextStage={() => setActiveStage('motion')}
                      onApproveNext={handleApproveNext}
                      onGoToPlanning={() => setActiveStage('planning')}
                      onOpenMediaLibrary={() => switchWorkspaceTab('media')}
                      actionBusy={actionBusy}
                    />
                  )}
                  {activeStage === 'motion' && (
                    <MotionStageView
                      project={activeProject}
                      onUpdateProject={handleUpdateProject}
                      onRegenerateMotion={() => handleRunStage('motion', '')}
                      onNotify={notify}
                      onRunStage={() => handleRunStage('motion', '')}
                      onNextStage={() => setActiveStage('montage')}
                      onApproveNext={handleApproveNext}
                      onGoToPlanning={() => setActiveStage('planning')}
                      actionBusy={actionBusy}
                    />
                  )}
                  {activeStage === 'montage' && (
                    <MontageStageView
                      project={activeProject}
                      assets={assets}
                      onSaveOutput={handleSaveStageOutput}
                      onUpdateProject={handleUpdateProject}
                      onRegenerateMontage={() => handleRunStage('montage', '')}
                      onRunStage={() => handleRunStage('montage', '')}
                      onNextStage={() => setActiveStage('covers')}
                      onApproveNext={handleApproveNext}
                      onGoToPlanning={() => setActiveStage('planning')}
                      actionBusy={actionBusy}
                    />
                  )}
                  {activeStage === 'covers' && (
                    <CoversStageView
                      project={activeProject}
                      onSelectCover={handleSelectCover}
                      onUpdateProject={handleUpdateProject}
                      onRegenerateCovers={() => handleRunStage('covers', '')}
                      onRunStage={() => handleRunStage('covers', '')}
                      onNextStage={() => setActiveStage('export')}
                      onApproveNext={handleApproveNext}
                      actionBusy={actionBusy}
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

            {/* Bottom Collapsible Agent Console Drawer (Level 1 Surface) */}
            <div className="border-t border-studio-border-subtle bg-studio-s1 shrink-0">
              <div className="px-4 py-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  aria-expanded={logsOpen}
                  aria-controls="agent-logs-panel"
                  onClick={() => setLogsOpen((v) => !v)}
                  className="flex items-center gap-2.5 text-xs text-studio-secondary hover:text-studio-primary min-w-0 flex-1 text-start"
                >
                  <Terminal className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="font-bold shrink-0">سجل الوكلاء</span>
                  {errorWarnCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[10px] font-mono">
                      {errorWarnCount} تنبيه
                    </span>
                  )}
                  {latestLog && (
                    <span className="text-[11px] font-mono text-studio-muted truncate">
                      — [{latestLog.stage}] {latestLog.message}
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {logsOpen && (
                    <>
                      <div className="hidden sm:flex items-center gap-1 bg-studio-recessed p-0.5 rounded-lg border border-studio-border-subtle">
                        {[
                          { id: 'all', label: 'الكل' },
                          { id: 'success', label: 'نجاح' },
                          { id: 'warn', label: 'تحذير' },
                          { id: 'error', label: 'خطأ' },
                        ].map((lf) => (
                          <button
                            key={lf.id}
                            onClick={() => setLogFilter(lf.id)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                              logFilter === lf.id
                                ? 'bg-studio-s2 text-cyan-300'
                                : 'text-studio-muted hover:text-studio-primary'
                            }`}
                          >
                            {lf.label}
                          </button>
                        ))}
                      </div>
                      {confirmClearLogs ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={handleClearLogs}
                            className="text-[10px] bg-rose-600 hover:bg-rose-500 text-white font-bold px-2 py-1 rounded transition"
                          >
                            تأكيد المسح
                          </button>
                          <button
                            onClick={() => setConfirmClearLogs(false)}
                            className="text-[10px] bg-studio-s2 text-studio-secondary px-2 py-1 rounded"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmClearLogs(true)}
                          disabled={allLogs.length === 0}
                          className="text-[10px] text-studio-muted hover:text-rose-300 px-2 py-1 rounded bg-studio-s2 disabled:opacity-40 transition"
                        >
                          مسح
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setLogsOpen((v) => !v)}
                    aria-expanded={logsOpen}
                    aria-controls="agent-logs-panel"
                    aria-label={logsOpen ? 'إغلاق السجل' : 'فتح السجل'}
                    className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded-lg text-studio-muted hover:text-studio-primary transition"
                  >
                    {logsOpen ? <ChevronDown className="w-4 h-4" aria-hidden="true" /> : <ChevronUp className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>

              {logsOpen && (
                <div
                  id="agent-logs-panel"
                  className="px-4 pb-3 pt-2 border-t border-studio-border-subtle max-h-44 overflow-y-auto font-mono text-[11px] space-y-1.5 bg-studio-recessed"
                >
                  {filteredLogs.length === 0 ? (
                    <div className="text-studio-muted py-2">لا توجد سجلات مطابقة.</div>
                  ) : (
                    filteredLogs.map((log) => (
                      <div key={log.id} className="flex items-start gap-2.5">
                        <bdi dir="ltr" className="text-studio-muted shrink-0">
                          {new Date(log.time).toLocaleTimeString('en-GB')}
                        </bdi>
                        <bdi dir="ltr" className="px-1.5 rounded bg-studio-s2 border border-studio-border text-cyan-300 shrink-0">
                          {log.stage}
                        </bdi>
                        <span
                          dir="auto"
                          className={
                            log.level === 'error'
                              ? 'text-rose-300'
                              : log.level === 'success'
                                ? 'text-teal-300'
                                : log.level === 'warn'
                                  ? 'text-amber-300'
                                  : 'text-studio-secondary'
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

      <CommandPaletteModal
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        projects={projects}
        stages={STAGES}
        activeProject={activeProject}
        canUndo={canUndo}
        canRedo={canRedo}
        onSelectProject={(id) => setActiveId(id)}
        onSelectStage={(id) => setActiveStage(id)}
        onSelectTab={switchWorkspaceTab}
        onNewProject={() => setNewModalOpen(true)}
        onRunPipeline={handleRunAll}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onToggleLogs={() => setLogsOpen((v) => !v)}
        onOpenSettings={(tab) => setSettingsModal({ open: true, tab })}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <HelpModal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        onResetOnboarding={() => {
          setOnboardingDismissed(false);
          try {
            localStorage.removeItem('agent-studio-onboarding-dismissed');
          } catch {}
        }}
      />

      {/* Jakob's Law: In-app unsaved changes dialog (Level 4 Modal) */}
      <Modal
        isOpen={Boolean(pendingTabSwitch)}
        onClose={() => setPendingTabSwitch(null)}
        titleId="unsaved-modal-title"
        size="sm"
        className="p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300 shrink-0">
            <AlertCircle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 id="unsaved-modal-title" className="text-sm font-bold text-studio-primary">تغييرات غير محفوظة</h3>
            <p className="text-xs text-studio-secondary mt-1 leading-relaxed">
              لديك تعديلات لم يتم حفظها في صفحة المحتوى والإعدادات. هل تريد تجاهلها والمتابعة؟
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="subtle" onClick={() => setPendingTabSwitch(null)}>
            البقاء في الصفحة
          </Button>
          <Button
            variant="warning"
            onClick={() => {
              const target = pendingTabSwitch;
              setPendingTabSwitch(null);
              setContentDirty(false);
              setWorkspaceTab(target);
            }}
          >
            تجاهل التغييرات والمتابعة
          </Button>
        </div>
      </Modal>
    </div>
  );
}
