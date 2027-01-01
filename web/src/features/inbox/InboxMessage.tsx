import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { queries } from '../../shared/api/queries';
import type { DmMessage } from '../../shared/api/types';
import { InboxPaperRemark } from './InboxPaperRemark';
import { InboxPaperArchive } from './InboxPaperArchive';
import { InboxPaperRun } from './InboxPaperRun';

/**
 * One message in a chat: the paper it names, the photo or document it carries, and the words. A photo
 * shows as a photo and a document as a file with its size (his section 14).
 */
export function InboxMessage({ message, own, time, conversationId }: { message: DmMessage; own: boolean; time: string; conversationId: string }) {
  const file = useQuery({
    queryKey: ['dm-attachment', message.attachment_id],
    queryFn: () => queries.dmAttachmentUrl(message.attachment_id!),
    enabled: Boolean(message.attachment_id),
    staleTime: 5 * 60_000,
  });
  const image = Boolean(message.attachment_mime?.startsWith('image/'));
  const sticker = useQuery({
    queryKey: ['dm-sticker', message.sticker_id],
    queryFn: () => queries.dmStickerUrl(message.sticker_id!),
    enabled: Boolean(message.sticker_id),
    staleTime: 5 * 60_000,
  });
  return (
    <div className={`inbox__msg${own ? ' inbox__msg--own' : ''}`}>
      <div className={`inbox__bubble${message.sticker_id ? ' inbox__bubble--sticker' : ''}`}>
        {!own && <div className="inbox__sender">{message.sender_name}</div>}
        {message.document_id && (
          <Link to={`/documents/${message.document_id}`} className="inbox__doclink">
            <FileText size={14} aria-hidden="true" />
            {message.document_number ?? message.document_summary ?? message.document_id}
          </Link>
        )}
        {message.attachment_id && file.data && message.attachment_mime?.startsWith('audio/') && (
          <audio className="inbox__voice" controls src={file.data} aria-label={message.attachment_name ?? ''} />
        )}
        {message.attachment_id && file.data && !message.attachment_mime?.startsWith('audio/') && (
          image
            ? <a className="inbox__photo" href={file.data} target="_blank" rel="noreferrer">
                <img src={file.data} alt={message.attachment_name ?? ''} />
              </a>
            : <a className="inbox__doclink" href={file.data} target="_blank" rel="noreferrer">
                <FileText size={14} aria-hidden="true" /> {message.attachment_name}
                {message.attachment_size ? ` · ${Math.max(1, Math.round(message.attachment_size / 1024))} KB` : ''}
              </a>
        )}
        {message.sticker_id && sticker.data && (
          <img className="inbox__sticker" src={sticker.data} alt={message.sticker_label ?? ''} />
        )}
        {message.document_id && <InboxPaperRemark documentId={message.document_id} />}
        {message.document_id && <InboxPaperArchive documentId={message.document_id} />}
        {message.document_id && <InboxPaperRun conversationId={conversationId} documentId={message.document_id} />}
        {message.body && <div className="inbox__body">{message.body}</div>}
        <div className="inbox__msgtime">{time}</div>
      </div>
    </div>
  );
}
