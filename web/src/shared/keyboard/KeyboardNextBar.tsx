import { useEffect, useRef } from 'react';
import { useViewModelState } from '../hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import './KeyboardNextBar.css';

/**
 * On a small screen the on-screen keyboard covers the bottom of the form,
 * so the way forward (the next field, then Save) is hidden exactly while
 * the person is typing. This bar rides on top of the keyboard -- its
 * offset is the visual viewport's uncovered strip -- and its Next button
 * moves to the next field, or to the form's submit button from the last
 * field. It only exists while a field inside the form is focused and the
 * screen is small; on a desktop it never renders.
 */

const SMALL_SCREEN = '(max-width: 900px)';
const FOCUSABLE = 'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])';

/** Height of the strip the keyboard covers, from the visual viewport. */
export function keyboardInset(viewport: { height: number; offsetTop: number }, innerHeight: number): number {
  return Math.max(0, innerHeight - viewport.height - viewport.offsetTop);
}

interface KeyboardBarView { visible: boolean; inset: number; isLast: boolean }
const INITIAL_KEYBOARD_BAR: KeyboardBarView = { visible: false, inset: 0, isLast: false };

export function KeyboardNextBar() {
  const { t } = useTranslation();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const { state, setter } = useViewModelState(INITIAL_KEYBOARD_BAR);
  const { visible, inset, isLast } = state;
  const setVisible = setter('visible'); const setInset = setter('inset'); const setIsLast = setter('isLast');

  useEffect(() => {
    const form = anchorRef.current?.closest('form');
    if (!form) return;
    if (typeof window.matchMedia !== 'function') return;
    const small = window.matchMedia(SMALL_SCREEN);

    const fields = () => [...form.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
    const sync = () => {
      const active = document.activeElement as HTMLElement | null;
      const inForm = Boolean(active && form.contains(active) && active.matches(FOCUSABLE));
      setVisible(small.matches && inForm);
      if (inForm && active) {
        const list = fields();
        setIsLast(list.indexOf(active) >= list.length - 1);
      }
      const vv = window.visualViewport;
      setInset(vv ? keyboardInset(vv, window.innerHeight) : 0);
    };

    sync();
    form.addEventListener('focusin', sync);
    form.addEventListener('focusout', sync);
    small.addEventListener?.('change', sync);
    window.visualViewport?.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('scroll', sync);
    return () => {
      form.removeEventListener('focusin', sync);
      form.removeEventListener('focusout', sync);
      small.removeEventListener?.('change', sync);
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
    };
  }, [setInset, setIsLast, setVisible]);

  const goNext = () => {
    const form = anchorRef.current?.closest('form');
    if (!form) return;
    const list = [...form.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const active = document.activeElement as HTMLElement | null;
    const index = active ? list.indexOf(active) : -1;
    const next = list[index + 1];
    if (next) {
      next.focus();
      next.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    // Last field: bring the submit action into view above the keyboard
    // instead of leaving it buried under it.
    const submit = form.querySelector<HTMLElement>('button[type="submit"]:not([disabled])');
    if (submit) {
      submit.focus();
      submit.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } else {
      active?.blur();
    }
  };

  return (
    <>
      <span ref={anchorRef} hidden />
      {visible && (
        <div className="keyboard-next-bar" style={{ bottom: inset }} data-testid="keyboard-next-bar">
          <button type="button" className="btn btn--primary keyboard-next-bar__next" onMouseDown={(e) => e.preventDefault()} onClick={goNext}>
            {isLast ? t('common.save') : t('common.next')}
          </button>
        </div>
      )}
    </>
  );
}
