import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Trash2, Upload } from 'lucide-react';
import { Button } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useInboxStickers } from './useInboxStickers';

/**
 * The sticker set, opened from the composer: send one, or make a new one from a picture on the device
 * (his section 14: "send ... stickers, create stickers").
 */
export function InboxStickerPicker({ onPick, onClose }: { onPick: (stickerId: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const stickers = useInboxStickers();
  const items = stickers.list.data?.items ?? [];
  return (
    <div className="inbox__stickers" role="dialog" aria-label={t('inbox.stickers')}>
      <div className="inbox__stickershead">
        <strong>{t('inbox.stickers')}</strong>
        <Button variant="ghost" onClick={onClose} aria-label={t('common.close')}>{t('common.close')}</Button>
      </div>
      {items.length === 0 ? <p className="inbox__stickersempty">{t('inbox.noStickers')}</p> : (
        <ul className="inbox__stickersgrid">
          {items.map((sticker) => (
            <li key={sticker.id}>
              <StickerButton id={sticker.id} label={sticker.file_name} onPick={onPick} />
              <Button variant="ghost" aria-label={`${t('inbox.deleteSticker')} ${sticker.file_name}`}
                onClick={() => stickers.remove.mutate(sticker.id)}><Trash2 size={13} /></Button>
            </li>
          ))}
        </ul>
      )}
      <label className="inbox__attach">
        <Upload size={14} aria-hidden="true" /> {t('inbox.newSticker')}
        <input type="file" accept="image/*" hidden aria-label={t('inbox.newSticker')}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) stickers.create.mutate(file);
            event.target.value = '';
          }} />
      </label>
    </div>
  );
}

/** One sticker in the set, drawn from its own file. */
function StickerButton({ id, label, onPick }: { id: string; label: string; onPick: (id: string) => void }) {
  const file = useQuery({ queryKey: ['dm-sticker', id], queryFn: () => queries.dmStickerUrl(id), staleTime: 5 * 60_000 });
  if (!file.data) return null;
  return (
    <button type="button" className="inbox__stickerbtn" onClick={() => onPick(id)} aria-label={label}>
      <img src={file.data} alt={label} />
    </button>
  );
}
