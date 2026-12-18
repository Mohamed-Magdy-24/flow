import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { SignaturesPage } from './SignaturesPage';

vi.mock('../account/SignatureCard', () => ({
  SignatureCard: () => <div>signature manager</div>,
}));

describe('the dedicated signatures settings page', () => {
  it('explains writing on paper and photographing it, and reuses the signature manager', () => {
    render(<SignaturesPage />);
    expect(screen.getByRole('heading', { name: 'Signatures' })).toBeInTheDocument();
    expect(screen.getByText(/Write your signature with a dark pen on plain white paper/i)).toBeInTheDocument();
    expect(screen.getByText(/Photograph it straight-on/i)).toBeInTheDocument();
    expect(screen.getByText(/Upload the photo below/i)).toBeInTheDocument();
    expect(screen.getByText(/choose which signature is active/i)).toBeInTheDocument();
    expect(screen.getByText(/Only the extracted signature is shown and stored/i)).toBeInTheDocument();
    expect(screen.getByText('signature manager')).toBeInTheDocument();
  });
});
