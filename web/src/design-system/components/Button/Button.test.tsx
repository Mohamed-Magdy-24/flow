import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './Button';

describe('Button micro-interactions (#33)', () => {
  it('confirmed rests in place: check draws, label stays, readers hear it', () => {
    const { container } = render(
      <Button variant="secondary" confirmed confirmedLabel="All read">
        All read
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'All read' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-confirmed', 'true');
    expect(container.querySelector('.btn__confirm-check path')).not.toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('All read');
  });

  it('unconfirmed is an ordinary pressable button with no check', () => {
    const { container } = render(<Button>Mark all as read</Button>);
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeEnabled();
    expect(container.querySelector('.btn__confirm-check')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
