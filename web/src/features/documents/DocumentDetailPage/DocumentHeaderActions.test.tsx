import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import '../../../i18n';
import { DocumentHeaderActions } from './DocumentHeaderActions';

/**
 * His rule: a user must never see a feature he has no permission for. The paper's own buttons are
 * decided per paper by the server (`doc.actions`), and the two that belong to the account by the
 * capability. Duplicate was the exception - it offered itself to anyone who could open the paper,
 * even when he may not create one - so it now asks the same question the create screen asks.
 */
const actions = {
  approve: false, receive: false, return: false, relay: false, edit: false, submit: false, withdraw: false,
  purchase: false, pay: false, cancel: false, delete: false, forward: false, reassign: false,
  exportPdf: false, print: false,
};

const doc = (patch: object = {}) => ({
  id: 'd1', number: 'CDV-1', typeCode: 'CDV', creatorName: 'Hana', revision: 1, status: 'DRAFT',
  actions: { ...actions, ...patch }, payment: null, onBehalfOfName: null, deadline: null,
  pendingHolders: [], connections: [], currentStatus: null,
}) as never;

const show = (can: (action: string) => boolean, patch: object = {}) =>
  render(
    <MemoryRouter>
      <DocumentHeaderActions id="d1" doc={doc(patch)} can={can} runPending={false} archivePending={false}
        onRun={vi.fn()} onDialog={vi.fn()} onArchive={vi.fn()} onOpenConnection={vi.fn()} />
    </MemoryRouter>,
  );

describe('the paper offers only what this person may do with it', () => {
  it('offers no approve, return or duplicate when the server allowed none of them', () => {
    show(() => false);
    expect(screen.queryByRole('button', { name: /^Approve$/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Return$/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Duplicate/ })).toBeNull();
  });

  it('offers approve and return when the paper itself allows them', () => {
    show(() => false, { approve: true, return: true });
    expect(screen.getByRole('button', { name: /^Approve$/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Return$/ })).toBeTruthy();
  });

  it('offers duplicate only to a person who may create a paper', () => {
    show((a: string) => a === 'documents.create');
    expect(screen.getByRole('button', { name: /Duplicate/ })).toBeTruthy();
  });

  it('offers filing and e-invoicing only with their own capabilities', () => {
    show(() => false);
    expect(screen.queryByRole('button', { name: /File it now|Archive/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /e-invoice|E-invoice/ })).toBeNull();
  });
});
