import { fireEvent, render, screen } from '@testing-library/react';
import { PasswordInput } from './Field';

function renderField(value = 'secret-123') {
  return render(
    <PasswordInput label="Password" showLabel="Show password" hideLabel="Hide password" value={value} onChange={() => undefined} />,
  );
}

describe('PasswordInput', () => {
  it('starts hidden, with a show button that is not pressed', () => {
    renderField();
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');
    const button = screen.getByRole('button', { name: 'Show password' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('click shows the password and switches the label to hide', () => {
    renderField();
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    const button = screen.getByRole('button', { name: 'Hide password' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  it('click again hides the password and switches the label back to show', () => {
    renderField();
    const button = screen.getByRole('button', { name: 'Show password' });
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Show password' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps the typed value when toggling', () => {
    renderField('secret-123');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveValue('secret-123');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(screen.getByLabelText('Password')).toHaveValue('secret-123');
  });

  it('the toggle is a native button outside the form submit, reachable by keyboard', () => {
    renderField();
    const button = screen.getByRole('button', { name: 'Show password' });
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('type', 'button');
    expect(button.tabIndex).toBeGreaterThanOrEqual(0);
    button.focus();
    expect(document.activeElement).toBe(button);
  });
});
