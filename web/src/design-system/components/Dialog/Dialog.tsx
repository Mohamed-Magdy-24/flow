import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from '../../../shared/hooks/useFocusTrap';
import { useScrollLock } from '../../../shared/hooks/useScrollLock';
import './Dialog.css';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  actions: ReactNode;
  /** A dialog that carries a table, so its columns are not squeezed into a reading column. */
  wide?: boolean;
}

export function Dialog({ title, onClose, children, actions, wide }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Escape reads the newest onClose through a ref, so the listener can be registered once.
  const onCloseRef = useRef(onClose);
  // The page behind a dialog never scrolls; the dialog scrolls inside itself.
  useScrollLock(true);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Focus moves into the dialog once, when it opens, and back to the opener when it closes.
  // It must not depend on the callbacks: a caller that rebuilds onClose on every render would
  // otherwise steal the caret out of the field on every keystroke.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => previous?.focus();
  }, []);

  // Tab cycles inside the dialog instead of walking out to the page behind it.
  useFocusTrap(ref);

  // Escape closes, always through the newest callback.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseRef.current();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Rendered at the top of the document: a card that carries a transform (the page transition does)
  // would otherwise become the containing block of this fixed overlay and the dialog would sit
  // inside the card, under the content below it.
  return createPortal(
    <div className="dialog-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={wide ? 'dialog dialog--wide' : 'dialog'} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <h2 className="dialog__title">{title}</h2>
        {children}
        <div className="dialog__actions">{actions}</div>
      </div>
    </div>,
    document.body,
  );
}
