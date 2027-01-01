import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { TypeCanvasInspector } from './TypeCanvasFields';

/**
 * A refused save of a paper's own layout names the value it refused; the field that carries that
 * value shows the sentence, so a person fixes the one thing instead of re-reading the whole paper.
 */
const node = { id: 'n1', kind: 'field_group', label: 'Amounts', config: {} } as never;

const show = (refusal?: { [property: string]: string }) =>
  render(<TypeCanvasInspector node={node} cycleList={[]} labelOf={() => 'Amounts'} onUpdate={vi.fn()} onFields={vi.fn()}
    fieldsOf={() => []} refusal={refusal} />);

describe('a refused paper layout says why', () => {
  it('marks the name and shows its reason once', () => {
    show({ label: 'A name is needed.' });
    expect(screen.getByLabelText(/Name/).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getAllByText('A name is needed.')).toHaveLength(1);
  });

  it('says nothing when nothing was refused', () => {
    show();
    expect(screen.getByLabelText(/Name/).getAttribute('aria-invalid')).toBe('false');
  });
});
