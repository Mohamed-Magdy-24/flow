import { useTranslation } from 'react-i18next';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { MessageSquarePlus } from 'lucide-react';
import { Button, Textarea } from '../../../design-system/components';
import { useOptionalAuth } from '../../../shared/auth/AuthContext';
import type { BoardNode } from './boardTypes';

/**
 * Node comments (#8): a note a manager leaves on one card ("the CFO asked for the bank letter
 * here"). Comments live in the node's config, so they travel with the canvas through save,
 * draft/publish, version rollback and cycle copy — node ids are regenerated on every save,
 * so a side table keyed by id would orphan them.
 */
export interface NodeComment { id: string; authorId: string; authorName: string; body: string; at: string }

export function nodeComments(node: BoardNode): NodeComment[] {
  const raw = node.config?.comments;
  if (!Array.isArray(raw)) return [];
  return raw.filter((c): c is NodeComment =>
    typeof c === 'object' && c !== null
    && typeof (c as NodeComment).body === 'string'
    && typeof (c as NodeComment).authorName === 'string');
}

export function NodeComments({ node, readOnly, update }: {
  node: BoardNode;
  readOnly?: boolean;
  update: (patch: Partial<BoardNode>) => void;
}) {
  const { t, i18n } = useTranslation();
  const profile = useOptionalAuth()?.profile ?? null;
  const { state, setter } = useViewModelState({ draft: '' });
  const { draft } = state; const setDraft = setter('draft');
  const comments = nodeComments(node);
  const add = () => {
    const body = draft.trim();
    if (!body || !profile) return;
    const comment: NodeComment = {
      id: `c-${Date.now()}`, authorId: profile.id, authorName: profile.fullName,
      body: body.slice(0, 500), at: new Date().toISOString(),
    };
    update({ config: { ...node.config, comments: [...comments, comment].slice(-50) } });
    setDraft('');
  };
  return (
    <div className="cboard__comments">
      <p className="cboard__commentsTitle">{t('canvas.nodeComments')}</p>
      {comments.length === 0 && <p className="cboard__commentsEmpty">{t('canvas.nodeCommentsEmpty')}</p>}
      <ul>
        {comments.map((comment) => (
          <li key={comment.id}>
            <strong>{comment.authorName}</strong>
            <span>{new Date(comment.at).toLocaleDateString(i18n.language)}</span>
            <p>{comment.body}</p>
          </li>
        ))}
      </ul>
      {!readOnly && (
        <>
          <Textarea label={t('canvas.nodeComments')} required value={draft} onChange={(e) => setDraft(e.target.value)}
            placeholder={t('canvas.nodeCommentHint')} rows={2} maxLength={500} />
          <Button variant="secondary" size="sm" disabled={!draft.trim()} onClick={add}>
            <MessageSquarePlus size={14} />{t('canvas.nodeCommentAdd')}
          </Button>
        </>
      )}
    </div>
  );
}
