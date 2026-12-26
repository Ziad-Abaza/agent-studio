import React, { useRef } from 'react';
import { useFocusTrap } from '../../hooks/useFocusTrap';

const MAX_WIDTHS = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
};

/**
 * Accessible WCAG 2.2 Modal Dialog with focus trapping, Escape handling,
 * backdrop click to close, and automatic focus restoration.
 */
export function Modal({
  isOpen,
  onClose,
  titleId,
  descriptionId,
  size = 'lg',
  initialFocusRef = null,
  className = '',
  children,
}) {
  const panelRef = useRef(null);
  useFocusTrap(isOpen, panelRef, onClose, initialFocusRef);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full ${MAX_WIDTHS[size] || MAX_WIDTHS.lg} rounded-2xl studio-elev-4 border overflow-hidden flex flex-col max-h-[92dvh] focus:outline-none ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
