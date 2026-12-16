import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DotMatrix } from './DotMatrix';
import { NetworkGraph } from './NetworkGraph';
import { StatCards } from './StatCards';
import { StepTimeline } from './StepTimeline';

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
    expect(container.querySelectorAll('.ng__halo')).toHaveLength(2);
  });
});

describe('the run', () => {
  const steps = [
    { id: '1', label: 'Stage 1', percent: 33, state: 'done' as const, caption: 'Approved by Dina' },
    { id: '2', label: 'Stage 2', percent: 66, state: 'current' as const, caption: 'Waiting here now' },
    { id: '3', label: 'Stage 3', percent: 100, state: 'todo' as const, caption: 'Not reached yet' },
  ];

  it('shows the live stage only: no play, no scrubber, no replay', () => {
    const { container } = render(<StepTimeline steps={steps} label="The run" projectionLabel="Still to come" />);
    expect(container.querySelectorAll('.st__marker')).toHaveLength(3);
    expect(container.textContent).toContain('Waiting here now');
    expect(container.textContent).toContain('66%');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('slider')).toBeNull();
  });

  it('moves the fill and caption when the paper really moves to its next stage', () => {
    const { container, rerender } = render(<StepTimeline steps={steps} label="The run" projectionLabel="Still to come" />);
    expect((container.querySelector('.st__fill') as HTMLElement).style.inlineSize).toBe('66%');
    const moved = steps.map((step, i) => ({
      ...step,
      state: (i < 2 ? 'done' : 'current') as 'done' | 'current',
      caption: i === 2 ? 'Waiting here now' : step.caption,
    }));
    rerender(<StepTimeline steps={moved} label="The run" projectionLabel="Still to come" />);
    expect((container.querySelector('.st__fill') as HTMLElement).style.inlineSize).toBe('100%');
    expect(container.querySelector('.st__badge--focus')?.textContent).toBe('100%');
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

});
