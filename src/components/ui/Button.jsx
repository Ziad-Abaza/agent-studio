import React from 'react';
import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-studio-accent hover:bg-studio-accent-hover active:bg-studio-accent-active text-studio-on-accent shadow-lg shadow-cyan-500/15 border border-transparent',
  secondary:
    'bg-studio-s2 hover:bg-studio-s3 active:bg-studio-s4 text-studio-primary border border-studio-border hover:border-studio-border-strong',
  subtle:
    'bg-studio-s3 hover:bg-studio-s4 text-studio-primary border border-studio-border-strong',
  ghost:
    'bg-transparent hover:bg-studio-s2 active:bg-studio-s3 text-studio-secondary hover:text-studio-primary border border-transparent',
  warning:
    'bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-studio-on-accent shadow-lg shadow-amber-500/15 border border-transparent',
  danger:
    'bg-rose-500/15 hover:bg-rose-500/25 active:bg-rose-500/30 text-rose-200 border border-rose-400/45',
  dangerSolid:
    'bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white border border-transparent',
};

const SIZE_CLASSES = {
  sm: 'min-h-[32px] px-3 py-1.5 text-[11px] rounded-lg gap-1.5',
  md: 'min-h-[38px] px-4 py-2 text-xs rounded-xl gap-2',
  lg: 'min-h-[44px] px-5 py-2.5 text-sm rounded-xl gap-2',
  icon: 'min-w-[36px] min-h-[36px] p-2 rounded-xl',
  iconSm: 'min-w-[28px] min-h-[28px] p-1.5 rounded-lg',
};

/**
 * Design System Button with full component states:
 * default, hover, active (pressed), focus-visible, disabled, and loading (aria-busy).
 */
export const Button = React.forwardRef(function Button(
  {
    variant = 'secondary',
    size = 'md',
    loading = false,
    disabled = false,
    icon: Icon = null,
    type = 'button',
    className = '',
    children,
    ...props
  },
  ref
) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center font-bold transition duration-150 select-none active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100 ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.secondary} ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
      ) : Icon ? (
        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
});
