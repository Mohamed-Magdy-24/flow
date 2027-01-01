import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WorkflowApproveFields } from './WorkflowNodeFields';

const t = ((key: string) => key) as unknown as Parameters<typeof WorkflowApproveFields>[0]['t'];

describe('the approve card', () => {
  it('offers one setting - the person who executes the paper - and no text to write', () => {
    const { container } = render(<WorkflowApproveFields cfg={{}} setConfig={() => undefined} people={[{ id: 'u1', fullName: 'Nour Hassan' }]} t={t} />);
    expect(screen.getByText('automation.canvas.executor')).toBeInTheDocument();
    expect(screen.getByText('automation.canvas.approveHint')).toBeInTheDocument();
    expect(container.querySelector('textarea')).toBeNull();
    expect(container.querySelector('input[type=text]')).toBeNull();
  });
});
