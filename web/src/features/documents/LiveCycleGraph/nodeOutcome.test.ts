import { describe, expect, it } from 'vitest';
import type { CycleGraphNode, DocumentDetail } from '../../../shared/api/types';
import { nodeOutcome } from './nodeOutcome';
import { elapsedText } from './elapsedText';

const node = (patch: Partial<CycleGraphNode> = {}): CycleGraphNode => ({
  id: 'n1', kind: 'approval', label: 'GM', icon: 'stamp', posX: 0, posY: 0, ownerKind: 'role',
  ownerName: 'Hana Fahmy', ownerRole: 'gm', stepNo: 2, condition: null, requiresSignature: false,
  state: 'current', ...patch,
});

const doc = (patch: Partial<DocumentDetail> = {}): DocumentDetail => ({
  steps: [], pendingHolders: [], blocker: null, where: null, waitingReason: null, revision: 1,
  ...patch,
} as unknown as DocumentDetail);

describe('what happened inside a node', () => {
  it('a running node names who holds the paper, counts up from the server time, and says so', () => {
    const out = nodeOutcome(doc({
      pendingHolders: [{ id: 'u1', name: 'Hana Fahmy' }],
      blocker: { stage: 2, roleCode: 'gm', holders: [{ id: 'u1', name: 'Hana Fahmy' }], waitingHours: 3, since: '2027-01-02T10:00:00Z' },
    }), node());
    expect(out.state).toBe('running');
    expect(out.stateKey).toBe('canvas.nodeState.running');
    expect(out.received).toEqual(['Hana Fahmy']);
    expect(out.since).toBe('2027-01-02T10:00:00Z');
    expect(out.decision).toBeNull();
  });

  it('a done node carries who received it, what was sent back and the yes/no tally', () => {
    const out = nodeOutcome(doc({
      steps: [
        { step_no: 2, revision: 1, decision: 'approved', comment: 'Cleared to pay', decided_at: '2027-01-02T12:00:00Z', assignee_name: 'Hana Fahmy', on_behalf_name: null },
        { step_no: 2, revision: 1, decision: 'approved', comment: null, decided_at: '2027-01-02T12:30:00Z', assignee_name: 'Omar Said', on_behalf_name: null },
        { step_no: 2, revision: 1, decision: 'rejected', comment: 'Wrong cost centre', decided_at: '2027-01-02T13:00:00Z', assignee_name: 'Nada Ali', on_behalf_name: null },
      ],
    }), node({ state: 'completed' }));
    expect(out.state).toBe('done');
    expect(out.received).toEqual(['Hana Fahmy', 'Omar Said', 'Nada Ali']);
    expect(out.decision).toBe('rejected');
    expect(out.sent).toBe('Wrong cost centre');
    expect([out.yes, out.no]).toEqual([2, 1]);
    expect(out.doneAt).toBe('2027-01-02T13:00:00Z');
    expect(out.since).toBeNull();
  });

  it('a node the paper never reached is not executed, with no result invented', () => {
    const out = nodeOutcome(doc(), node({ state: 'upcoming', stepNo: 5 }));
    expect(out.state).toBe('not_executed');
    expect(out.received).toEqual(['Hana Fahmy']);
    expect([out.yes, out.no, out.decision, out.sent, out.since, out.doneAt]).toEqual([0, 0, null, null, null, null]);
  });

  it('a branch side the paper did not take is not executed too', () => {
    expect(nodeOutcome(doc(), node({ state: 'not_taken' })).state).toBe('not_executed');
  });
});

describe('the timer reads at a glance', () => {
  const unit = (key: 'd' | 'h' | 'm' | 's', n: number) => `${n}${key}`;
  it('shows the largest two units', () => {
    expect(elapsedText(5_000, unit)).toBe('5s');
    expect(elapsedText(65_000, unit)).toBe('1m 5s');
    expect(elapsedText(3 * 3600_000 + 14 * 60_000, unit)).toBe('3h 14m');
    expect(elapsedText(26 * 3600_000, unit)).toBe('1d 2h');
  });
  it('never counts backwards', () => {
    expect(elapsedText(-5_000, unit)).toBe('0s');
  });
});
