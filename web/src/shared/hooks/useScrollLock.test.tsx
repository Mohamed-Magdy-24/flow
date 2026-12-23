import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useScrollLock } from './useScrollLock';

function Lock({ active = true }: { active?: boolean }) {
  useScrollLock(active);
  return null;
}

describe('useScrollLock', () => {
  it('locks while mounted and restores the previous overflow', () => {
    document.body.style.overflow = 'auto';
    const { unmount } = render(<Lock />);
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.body.dataset.scrollLocked).toBe('true');
    unmount();
    expect(document.body.style.overflow).toBe('auto');
    expect(document.body.dataset.scrollLocked).toBeUndefined();
    document.body.style.overflow = '';
  });

  it('stays locked until the last stacked overlay closes', () => {
    const first = render(<Lock />);
    const second = render(<Lock />);
    first.unmount();
    expect(document.body.style.overflow).toBe('hidden');
    second.unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('does nothing while inactive', () => {
    render(<Lock active={false} />);
    expect(document.body.style.overflow).toBe('');
  });
});
