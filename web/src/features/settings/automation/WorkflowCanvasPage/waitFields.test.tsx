import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WorkflowWaitFields } from './WorkflowNodeFields';

const t = ((key: string) => key) as unknown as Parameters<typeof WorkflowWaitFields>[0]['t'];

/** The condition editor the inspector passes in, kept to one field so the test reads the shape, not the editor. */
const conditionEditor = vi.fn((value: unknown) => <p>condition editor: {JSON.stringify(value ?? null)}</p>);

describe('the wait card', () => {
  it('offers a condition, and shows the condition editor only when it is chosen', () => {
    const { rerender } = render(<WorkflowWaitFields cfg={{ kind: 'duration', seconds: 60 }} setConfig={() => undefined} conditionEditor={conditionEditor} t={t} />);
    expect(screen.getByText('automation.canvas.waitSeconds')).toBeInTheDocument();
    expect(screen.queryByText(/condition editor/)).toBeNull();

    rerender(<WorkflowWaitFields cfg={{ kind: 'condition', condition: { field: 'paper.status', cmp: 'eq', value: 'IN_REVIEW' } }} setConfig={() => undefined} conditionEditor={conditionEditor} t={t} />);
    expect(screen.getByText(/condition editor/)).toBeInTheDocument();
    expect(screen.getByText('automation.canvas.waitPollSeconds')).toBeInTheDocument();
    expect(screen.getByText('automation.canvas.waitConditionHint')).toBeInTheDocument();
    expect(conditionEditor).toHaveBeenCalledWith({ field: 'paper.status', cmp: 'eq', value: 'IN_REVIEW' }, expect.any(Function));
  });
});
