import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DotMatrix } from './DotMatrix';
import { NetworkGraph } from './NetworkGraph';
import { StatCards } from './StatCards';
import { StepTimeline } from './StepTimeline';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the dot field', () => {
  it('draws the lit shape over the muted grid, and re-forms when the shape changes', () => {
    const cells = [{ x: 0, y: 2 }, { x: 1, y: 1, tone: 'accent' as const }];
    const { container, rerender } = render(<DotMatrix rows={4} cols={3} cells={cells} label="The path" signature="a" />);
    expect(screen.getByRole('img', { name: 'The path' })).toBeTruthy();
    expect(container.querySelectorAll('.dm__dot--muted')).toHaveLength(10);
    expect(container.querySelectorAll('.dm__dot--ink')).toHaveLength(1);
    expect(container.querySelectorAll('.dm__dot--accent')).toHaveLength(1);
    const firstShape = container.querySelector('.dm__shape');
    rerender(<DotMatrix rows={4} cols={3} cells={[{ x: 2, y: 0 }]} label="The path" signature="b" />);
    expect(container.querySelector('.dm__shape')).not.toBe(firstShape);
  });
});

describe('the network', () => {
  it('places one node per stage, joins them with edges, and marks the stage the paper is at', () => {
    const { container } = render(
      <NetworkGraph
        label="Stages"
        nodes={[
          { id: '1', label: 'Stage 1', state: 'done' },
          { id: '2', label: 'Stage 2', state: 'current' },
          { id: '3', label: 'Stage 3', state: 'todo' },
        ]}
        edges={[{ from: '1', to: '2' }, { from: '2', to: '3' }]}
      />,
    );
    expect(container.querySelectorAll('.ng__node')).toHaveLength(3);
    expect(container.querySelectorAll('.ng__edge')).toHaveLength(2);
    expect(container.querySelector('.ng__node--current')).toBeTruthy();
    expect(container.querySelectorAll('.ng__halo')).toHaveLength(1);
  });
});

describe('the run', () => {
  const steps = [
    { id: '1', label: 'Stage 1', percent: 33, state: 'done' as const, caption: 'Approved by Dina' },
    { id: '2', label: 'Stage 2', percent: 66, state: 'current' as const, caption: 'Waiting here now' },
    { id: '3', label: 'Stage 3', percent: 100, state: 'todo' as const, caption: 'Not reached yet' },
  ];

  it('opens on the stage the paper waits at and walks forward when played', async () => {
    vi.useFakeTimers();
    try {
      const { container } = render(
        <StepTimeline steps={steps} label="The run" projectionLabel="Still to come" playLabel="Play the run" pauseLabel="Stop" scrubLabel="Move along the run" />,
      );
      expect(container.querySelectorAll('.st__marker')).toHaveLength(3);
      expect(container.textContent).toContain('Waiting here now');
      act(() => screen.getByRole('button', { name: 'Play the run' }).click());
      act(() => vi.advanceTimersByTime(950));
      expect(container.textContent).toContain('Not reached yet');
      expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('moves to a stage the reader scrubs to', () => {
    render(
      <StepTimeline steps={steps} label="The run" projectionLabel="Still to come" playLabel="Play the run" pauseLabel="Stop" scrubLabel="Move along the run" />,
    );
    const scrub = screen.getByRole('slider', { name: 'Move along the run' });
    fireEvent.change(scrub, { target: { value: '0' } });
    expect(document.body.textContent).toContain('Approved by Dina');
  });
});

describe('the stat cards', () => {
  it('counts up to the real value, fills the bar to its share, and lists the people behind it', async () => {
    const { container } = render(
      <StatCards
        avatarLabel="Who has approved"
        stats={[
          { key: 'stages', label: 'Stages approved', value: 3, format: (v) => `${Math.round(v)} / 9`, barPercent: 33 },
          { key: 'days', label: 'Days in the cycle', value: 4 },
        ]}
        avatars={[{ name: 'Dina Department Manager' }]}
      />,
    );
    expect(container.querySelectorAll('.sc__card')).toHaveLength(2);
    expect(screen.getByText('33%')).toBeTruthy();
    expect(container.querySelectorAll('.sc__chip')).toHaveLength(1);
    expect(screen.getByText('DD')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('3 / 9')).toBeTruthy(), { timeout: 3000 });
  });

  it('lands on the value at once when the reader asked for less motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduced-motion'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    render(<StatCards stats={[{ key: 'days', label: 'Days in the cycle', value: 4 }]} />);
    expect(screen.getByText('4')).toBeTruthy();
  });
});
