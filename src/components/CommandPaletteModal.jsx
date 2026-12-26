import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  X,
  Plus,
  Play,
  Layers,
  Sliders,
  FolderOpen,
  Palette,
  Cpu,
  HelpCircle,
  Undo2,
  Redo2,
  Terminal,
  PanelLeft,
  Film,
  CornerDownLeft,
} from 'lucide-react';

export default function CommandPaletteModal({
  isOpen,
  onClose,
  projects = [],
  stages = [],
  activeProject,
  canUndo,
  canRedo,
  onSelectProject,
  onSelectStage,
  onSelectTab,
  onNewProject,
  onRunPipeline,
  onUndo,
  onRedo,
  onToggleSidebar,
  onToggleLogs,
  onOpenSettings,
  onOpenHelp,
}) {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setSelectedIdx(0);
    setTimeout(() => inputRef.current?.focus(), 10);
  }, [isOpen]);

  const items = useMemo(() => {
    const actions = [
      {
        id: 'new-project',
        group: 'إجراءات سريعة',
        label: 'إنشاء مشروع فيديو جديد',
        shortcut: 'Alt+N',
        icon: Plus,
        run: onNewProject,
      },
      ...(activeProject
        ? [
            {
              id: 'run-pipeline',
              group: 'إجراءات سريعة',
              label: 'تشغيل خط الإنتاج الكامل',
              shortcut: '',
              icon: Play,
              run: onRunPipeline,
            },
            {
              id: 'tab-pipeline',
              group: 'التنقل في الاستوديو',
              label: 'عرض خط الإنتاج (6 مراحل)',
              shortcut: '',
              icon: Layers,
              run: () => onSelectTab('pipeline'),
            },
            {
              id: 'tab-content',
              group: 'التنقل في الاستوديو',
              label: 'فتح المحتوى والإعدادات الكاملة',
              shortcut: '',
              icon: Sliders,
              run: () => onSelectTab('content'),
            },
            {
              id: 'tab-media',
              group: 'التنقل في الاستوديو',
              label: 'فتح مكتبة الخامات',
              shortcut: '',
              icon: FolderOpen,
              run: () => onSelectTab('media'),
            },
          ]
        : []),
      ...(canUndo
        ? [
            {
              id: 'undo',
              group: 'التحرير',
              label: 'تراجع عن آخر تعديل (Undo)',
              shortcut: 'Ctrl+Z',
              icon: Undo2,
              run: onUndo,
            },
          ]
        : []),
      ...(canRedo
        ? [
            {
              id: 'redo',
              group: 'التحرير',
              label: 'إعادة التعديل (Redo)',
              shortcut: 'Ctrl+Y',
              icon: Redo2,
              run: onRedo,
            },
          ]
        : []),
      ...stages.map((st, idx) => ({
        id: `stage-${st.id}`,
        group: 'مراحل الإنتاج',
        label: `الانتقال إلى: ${st.label}`,
        shortcut: `${idx + 1}`,
        icon: st.icon || Film,
        run: () => {
          onSelectTab('pipeline');
          onSelectStage(st.id);
        },
      })),
      {
        id: 'toggle-sidebar',
        group: 'الواجهة',
        label: 'إظهار / إخفاء قائمة المشاريع',
        shortcut: 'Ctrl+B',
        icon: PanelLeft,
        run: onToggleSidebar,
      },
      {
        id: 'toggle-logs',
        group: 'الواجهة',
        label: 'إظهار / إخفاء سجل الوكلاء',
        shortcut: 'Ctrl+J',
        icon: Terminal,
        run: onToggleLogs,
      },
      {
        id: 'brand-settings',
        group: 'الإعدادات والمساعدة',
        label: 'هوية البراند العامة',
        shortcut: '',
        icon: Palette,
        run: () => onOpenSettings('brand'),
      },
      {
        id: 'ai-settings',
        group: 'الإعدادات والمساعدة',
        label: 'إعدادات الذكاء الاصطناعي والصوت',
        shortcut: '',
        icon: Cpu,
        run: () => onOpenSettings('ai'),
      },
      {
        id: 'open-help',
        group: 'الإعدادات والمساعدة',
        label: 'دليل الاستخدام واختصارات لوحة المفاتيح',
        shortcut: '?',
        icon: HelpCircle,
        run: onOpenHelp,
      },
      ...projects.map((p) => ({
        id: `proj-${p.id}`,
        group: 'المشاريع',
        label: `فتح مشروع: ${p.title}`,
        shortcut: `${p.targetDuration || 45}s`,
        icon: Film,
        run: () => onSelectProject(p.id),
      })),
    ];

    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q)
    );
  }, [
    query,
    projects,
    stages,
    activeProject,
    canUndo,
    canRedo,
    onSelectProject,
    onSelectStage,
    onSelectTab,
    onNewProject,
    onRunPipeline,
    onUndo,
    onRedo,
    onToggleSidebar,
    onToggleLogs,
    onOpenSettings,
    onOpenHelp,
  ]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[selectedIdx]) {
      e.preventDefault();
      items[selectedIdx].run?.();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 pt-12 sm:pt-16"
      role="dialog"
      aria-modal="true"
      aria-label="لوحة الأوامر السريعة"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl studio-elev-4 border overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-studio-border bg-studio-s1">
          <Search className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            dir="auto"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-list"
            aria-activedescendant={items[selectedIdx] ? `cmd-opt-${items[selectedIdx].id}` : undefined}
            aria-label="ابحث عن أمر، مرحلة، إعداد، أو مشروع"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن أمر، مرحلة، إعداد، أو مشروع..."
            className="flex-1 bg-transparent text-sm text-studio-primary placeholder:text-studio-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="min-w-[28px] min-h-[28px] p-1.5 rounded-lg text-studio-muted hover:text-studio-primary hover:bg-studio-s3 transition inline-flex items-center justify-center"
            title="إغلاق (Esc)"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div
          id="command-palette-list"
          role="listbox"
          aria-label="قائمة الأوامر"
          className="max-h-80 overflow-y-auto p-2 space-y-1"
        >
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-studio-muted">
              لا توجد أوامر مطابقة لـ "<bdi dir="auto">{query}</bdi>"
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIdx;
              return (
                <button
                  key={item.id}
                  id={`cmd-opt-${item.id}`}
                  role="option"
                  aria-selected={isSelected}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => {
                    item.run?.();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-start transition ${
                    isSelected
                      ? 'bg-studio-s3 border border-cyan-400/50 text-studio-primary'
                      : 'border border-transparent text-studio-secondary hover:bg-studio-s2'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-cyan-300' : 'text-studio-muted'}`} aria-hidden="true" />
                    <span className="text-xs font-semibold truncate">{item.label}</span>
                    <span className="text-[10px] text-studio-muted shrink-0 hidden sm:inline">
                      {item.group}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.shortcut && (
                      <kbd dir="ltr" className="px-1.5 py-0.5 rounded bg-studio-recessed border border-studio-border text-[10px] font-mono text-studio-secondary bidi-isolate">
                        {item.shortcut}
                      </kbd>
                    )}
                    {isSelected && <CornerDownLeft className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-studio-border bg-studio-s1 flex items-center justify-between text-[10px] text-studio-muted">
          <span>استخدم الأسهم ↑↓ للتنقل و Enter للتنفيذ</span>
          <span>Esc للإغلاق</span>
        </div>
      </div>
    </div>
  );
}
