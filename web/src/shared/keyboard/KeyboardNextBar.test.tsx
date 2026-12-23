import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { keyboardInset, KeyboardNextBar } from './KeyboardNextBar';

function mockSmallScreen(matches: boolean) {
  vi.stubGlobal('matchMedia', vi.fn(() => ({
    matches,
    media: '(max-width: 900px)',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })));
}

function renderForm() {
  return render(
    <form>
      <input aria-label="first" />
      <input aria-label="second" />
      <button type="submit">Save draft</button>
      <KeyboardNextBar />
    </form>,
  );
}

describe('KeyboardNextBar', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows Next above the keyboard on a small screen and moves to the next field', () => {
    mockSmallScreen(true);
    renderForm();
    const first = screen.getByLabelText('first');
    fireEvent.focusIn(first);
    act(() => first.focus());
    fireEvent.focusIn(first);
    const bar = screen.getByTestId('keyboard-next-bar');
    expect(bar).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole('button'));
    expect(document.activeElement).toBe(screen.getByLabelText('second'));
  });

  it('offers Save from the last field and focuses the submit button', () => {
    mockSmallScreen(true);
    renderForm();
    const second = screen.getByLabelText('second');
    act(() => second.focus());
    fireEvent.focusIn(second);
    fireEvent.click(within(screen.getByTestId('keyboard-next-bar')).getByRole('button'));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save draft' }));
  });

  it('never renders on a wide screen', () => {
    mockSmallScreen(false);
    renderForm();
    const first = screen.getByLabelText('first');
    act(() => first.focus());
    fireEvent.focusIn(first);
    expect(screen.queryByTestId('keyboard-next-bar')).toBeNull();
  });

  it('computes the keyboard inset from the visual viewport', () => {
    expect(keyboardInset({ height: 400, offsetTop: 0 }, 800)).toBe(400);
    expect(keyboardInset({ height: 800, offsetTop: 0 }, 800)).toBe(0);
    expect(keyboardInset({ height: 900, offsetTop: 0 }, 800)).toBe(0);
  });
});
