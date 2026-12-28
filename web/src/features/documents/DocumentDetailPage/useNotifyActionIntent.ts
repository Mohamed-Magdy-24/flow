import { useEffect, useRef } from 'react';
import type { SetURLSearchParams } from 'react-router-dom';
import { decideNotifyAction, notifyActionIntent } from '../../../shared/push/web-push';
import type { Dialogs } from './Dialogs';

/**
 * Landing from a notification Approve/Return button (#36): the button only
 * carried the intent here (`?notifyAction=approve|return`); this opens the
 * same confirm dialog the header button opens, when the paper still offers
 * this person that action. A stale intent — already decided, moved on, or
 * not theirs — is reported and decides nothing. The parameter is stripped
 * either way, so a refresh or a shared link never reopens the dialog.
 */
export function useNotifyActionIntent(input: {
  id: string;
  params: URLSearchParams;
  setParams: SetURLSearchParams;
  /** The paper read has settled (loaded or refused); before that, wait. */
  settled: boolean;
  offered: { approve?: boolean; return?: boolean };
  openDialog: (dialog: Dialogs) => void;
  onStale: () => void;
}): void {
  const { id, params, setParams, settled, offered, openDialog, onStale } = input;
  const consumed = useRef<string | null>(null);
  const intent = notifyActionIntent(params);
  const approve = offered.approve === true;
  const ret = offered.return === true;
  useEffect(() => {
    if (!intent || !settled) return;
    const key = `${id}:${intent}`;
    if (consumed.current === key) return;
    consumed.current = key;
    const next = new URLSearchParams(params);
    next.delete('notifyAction');
    setParams(next, { replace: true });
    const decision = decideNotifyAction(intent, { approve, return: ret });
    if (decision === 'approve' || decision === 'return') openDialog(decision);
    else onStale();
  }, [id, intent, settled, approve, ret, params, setParams, openDialog, onStale]);
}
