import React, { useRef } from 'react';

/**
 * Accessible RTL-aware Tabs component implementing WAI-ARIA Tabs pattern:
 * - role="tablist", role="tab", aria-selected, roving tabIndex
 * - ArrowLeft / ArrowRight (RTL-aware), Home, End keyboard navigation
 */
export function Tabs({
  tabs,
  activeId,
  onChange,
  ariaLabel,
  idPrefix = 'tabs',
  variant = 'pill', // 'pill' | 'underline' | 'segmented'
  className = '',
}) {
  const tabRefs = useRef([]);

  const handleKeyDown = (e, idx) => {
    const isRtl =
      typeof document !== 'undefined' &&
      (document.documentElement.dir === 'rtl' || getComputedStyle(e.currentTarget).direction === 'rtl');

    const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
    const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';

    let nextIdx = null;
    if (e.key === nextKey) nextIdx = (idx + 1) % tabs.length;
    else if (e.key === prevKey) nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetTab = tabs[nextIdx];
      if (targetTab) {
        onChange(targetTab.id);
        tabRefs.current[nextIdx]?.focus();
      }
    }
  };

  const containerCls =
    variant === 'segmented'
      ? 'grid bg-studio-recessed p-1 rounded-xl border border-studio-border-subtle'
      : variant === 'underline'
        ? 'flex gap-2'
        : 'flex items-center gap-1.5 flex-wrap';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`${containerCls} ${className}`}
      style={variant === 'segmented' ? { gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` } : undefined}
    >
      {tabs.map((t, idx) => {
        const isSelected = activeId === t.id;
        const Icon = t.icon;

        let itemCls = '';
        if (variant === 'segmented') {
          itemCls = isSelected
            ? 'bg-studio-s2 text-cyan-300 shadow-sm'
            : 'text-studio-muted hover:text-studio-primary';
          itemCls += ' py-1.5 px-2 rounded-lg text-[11px] font-bold transition';
        } else if (variant === 'underline') {
          itemCls = isSelected
            ? 'border-cyan-400 text-cyan-300 bg-studio-s2'
            : 'border-transparent text-studio-muted hover:text-studio-primary';
          itemCls += ' inline-flex items-center gap-1.5 px-3.5 py-2 rounded-t-xl text-xs font-bold border-b-2 transition min-h-[36px]';
        } else {
          itemCls = isSelected
            ? 'bg-studio-s2 text-cyan-300 border-cyan-400/45 shadow-sm'
            : 'text-studio-secondary hover:text-studio-primary hover:bg-studio-s1 border-transparent';
          itemCls += ' inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition min-h-[36px]';
        }

        return (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`${idPrefix}-tab-${t.id}`}
            role="tab"
            type="button"
            aria-selected={isSelected}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={itemCls}
          >
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            <span>{t.label}</span>
            {t.badge && (
              <span className="text-amber-300 text-sm leading-none" aria-label="تعديلات غير محفوظة">
                {t.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
