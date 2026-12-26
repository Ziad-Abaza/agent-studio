import React from 'react';

const BADGE_VARIANTS = {
  neutral: 'bg-studio-s3 text-studio-secondary border-studio-border',
  info: 'bg-sky-500/15 text-sky-200 border-sky-400/40',
  warning: 'bg-amber-500/15 text-amber-200 border-amber-400/45',
  success: 'bg-teal-500/15 text-teal-200 border-teal-400/40',
  danger: 'bg-rose-500/15 text-rose-200 border-rose-400/45',
  accent: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40',
};

/**
 * Semantic status badge with CVD-safe icon + text pairing.
 */
export function Badge({
  variant = 'neutral',
  icon: Icon = null,
  spin = false,
  className = '',
  children,
  ...props
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral} ${className}`}
      {...props}
    >
      {Icon && <Icon className={`w-3 h-3 shrink-0 ${spin ? 'animate-spin' : ''}`} aria-hidden="true" />}
      {children}
    </span>
  );
}
