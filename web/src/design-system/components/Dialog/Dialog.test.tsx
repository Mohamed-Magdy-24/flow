import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';

/** A dialog form whose close callback is rebuilt on every render, as callers do. */
function TypingHarness() {
  const [value, setValue] = useState('');
  return (
    <Dialog title="Create user" onClose={() => undefined} actions={null}>
      <input
        aria-label="full name"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
    </Dialog>
  );
}

describe('Dialog', () => {
  it('locks background scroll while open and releases it on close', () => {
    const { unmount } = render(
      <Dialog title="Confirm" onClose={vi.fn()} actions={<button type="button">OK</button>}>
        <p>Body</p>
      </Dialog>,
    );
    expect(screen.getByRole('dialog', { name: 'Confirm' })).toBeTruthy();
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('closes on Escape and on overlay press, not on dialog press', () => {
    const onClose = vi.fn();
    const { container } = render(
      <Dialog title="Confirm" onClose={onClose} actions={null}>
        <p>Body</p>
      </Dialog>,
    );
    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(container.ownerDocument.querySelector('.dialog-overlay')!);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('keeps the caret in the field while the dialog re-renders on every keystroke', () => {
    render(<TypingHarness />);
    const input = screen.getByLabelText('full name') as HTMLInputElement;
    input.focus();
    for (const letter of 'Mohamed') {
      fireEvent.change(input, { target: { value: input.value + letter } });
      expect(document.activeElement).toBe(input);
    }
    expect(input.value).toBe('Mohamed');
  });

  it('keeps Tab inside the dialog: the last control wraps to the first', () => {
    render(
      <Dialog
        title="Create user"
        onClose={vi.fn()}
        actions={
          <>
            <button type="button">Cancel</button>
            <button type="button">Save</button>
          </>
        }
      >
        <input aria-label="first field" />
        <input aria-label="second field" />
      </Dialog>,
    );
    const save = screen.getByRole('button', { name: 'Save' });
    save.focus();
    const notPrevented = fireEvent.keyDown(save, { key: 'Tab' });
    expect(notPrevented).toBe(false);
    expect(document.activeElement).toBe(screen.getByLabelText('first field'));
  });

  it('keeps Shift+Tab inside the dialog: the first control wraps to the last', () => {
    render(
      <Dialog
        title="Create user"
        onClose={vi.fn()}
        actions={<button type="button">Save</button>}
      >
        <input aria-label="first field" />
      </Dialog>,
    );
    const first = screen.getByLabelText('first field');
    first.focus();
    const notPrevented = fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(notPrevented).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' }));
  });
});
