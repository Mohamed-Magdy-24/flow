import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from '../Button/Button';
import { SkeletonRows } from '../Skeleton/Skeleton';
import { FlowMark, LoadingMark } from './FlowMark';

describe('the Flow mark', () => {
  it('draws one paper joined to four ink stages and four muted stages', () => {
    const { container } = render(<FlowMark label="Flow" />);
    expect(screen.getByRole('img', { name: 'Flow' })).toBeTruthy();
    expect(container.querySelectorAll('.flow-mark__paper')).toHaveLength(1);
    expect(container.querySelectorAll('.flow-mark__node--cardinal')).toHaveLength(4);
    expect(container.querySelectorAll('.flow-mark__node--diagonal')).toHaveLength(4);
    expect(container.querySelectorAll('.flow-mark__edge')).toHaveLength(8);
    expect(container.querySelectorAll('.flow-mark__point')).toHaveLength(1);
  });

  it('is decoration beside the product name when it carries no label', () => {
    const { container } = render(<FlowMark />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('.flow-mark-wrap')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('.flow-mark--animated')).toBeNull();
    expect(container.querySelectorAll('.flow-mark__pulse')).toHaveLength(0);
  });

  it('orbits as a named status on the full screen, no visible text', () => {
    const { container } = render(<LoadingMark variant="screen" label="جارٍ التحميل" />);
    const status = screen.getByRole('status', { name: 'جارٍ التحميل' });
    expect(status.className).toContain('loading-mark--screen');
    expect(container.querySelector('.flow-mark--animated')).toBeTruthy();
    // The merged loop: one orbiting ring, eight drawing lines, eight travelling pulses.
    expect(container.querySelectorAll('.flow-mark__orbit')).toHaveLength(1);
    expect(container.querySelectorAll('.flow-mark__edge')).toHaveLength(8);
    expect(container.querySelectorAll('.flow-mark__pulse')).toHaveLength(8);
    expect(container.querySelectorAll('.flow-mark__node')).toHaveLength(8);
    // No word or label under the loading mark; the name is spoken only.
    expect(container.textContent).toBe('');
    expect(container.querySelector('.loading-mark__wordmark')).toBeNull();
  });

  it('uses the mobile size language: 96 full screen, 64 in a plate, capped by CSS', () => {
    const screenMark = render(<LoadingMark variant="screen" label="Loading" />);
    expect(
      (screenMark.container.querySelector('.flow-mark-wrap') as HTMLElement).style.getPropertyValue('--mark-size'),
    ).toBe('96px');
    screenMark.unmount();
    const inline = render(<LoadingMark label="Loading" />);
    expect(
      (inline.container.querySelector('.flow-mark-wrap') as HTMLElement).style.getPropertyValue('--mark-size'),
    ).toBe('64px');
  });

  it('stays silent inside a status region that already speaks', () => {
    const { container } = render(<SkeletonRows rows={3} label="جارٍ التحميل" />);
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status', { name: 'جارٍ التحميل' })).toBeTruthy();
    expect(container.querySelector('.flow-mark--animated')).toBeTruthy();
    expect(container.querySelectorAll('.skeleton')).toHaveLength(3);
  });

  it('puts the pulsing point on a loading button and nowhere else', () => {
    const { container, rerender } = render(<Button loading>حفظ</Button>);
    expect(container.querySelector('.btn__loading-point')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'حفظ' })).toHaveProperty('disabled', true);
    rerender(<Button>حفظ</Button>);
    expect(container.querySelector('.btn__loading-point')).toBeNull();
  });
});
