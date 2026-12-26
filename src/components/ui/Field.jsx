import React, { useId } from 'react';

const BASE_INPUT_CLS =
  'w-full rounded-xl bg-studio-recessed border px-3.5 py-2.5 text-sm text-studio-primary placeholder:text-studio-muted focus:outline-none transition';

/**
 * Accessible form Field wrapper binding label, hint, and error via aria-describedby.
 */
export function Field({ label, hint, error, required = false, id: propId, className = '', children }) {
  const autoId = useId();
  const id = propId || autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-studio-secondary">
          {label}
          {required && (
            <>
              <span className="text-rose-400 ms-1" aria-hidden="true">*</span>
              <span className="sr-only">(مطلوب)</span>
            </>
          )}
        </label>
      )}
      {typeof children === 'function' ? children({ id, describedBy, hasError: Boolean(error) }) : children}
      {hint && (
        <p id={hintId} className="text-[11px] text-studio-muted leading-relaxed">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-[11px] text-rose-300 font-semibold">
          {error}
        </p>
      )}
    </div>
  );
}

export const Input = React.forwardRef(function Input(
  { hasError = false, dir = 'auto', className = '', ...props },
  ref
) {
  return (
    <input
      ref={ref}
      dir={dir}
      aria-invalid={hasError || undefined}
      className={`${BASE_INPUT_CLS} ${
        hasError
          ? 'border-rose-400 focus:border-rose-400'
          : 'border-studio-border focus:border-studio-accent'
      } ${className}`}
      {...props}
    />
  );
});

export const Textarea = React.forwardRef(function Textarea(
  { hasError = false, dir = 'auto', className = '', ...props },
  ref
) {
  return (
    <textarea
      ref={ref}
      dir={dir}
      aria-invalid={hasError || undefined}
      className={`${BASE_INPUT_CLS} ${
        hasError
          ? 'border-rose-400 focus:border-rose-400'
          : 'border-studio-border focus:border-studio-accent'
      } ${className}`}
      {...props}
    />
  );
});
