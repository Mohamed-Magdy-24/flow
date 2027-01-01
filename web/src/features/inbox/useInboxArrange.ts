import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queries } from '../../shared/api/queries';

/**
 * What a person does to a chat from its row or its composer: pin it, archive it, or send a photo or
 * document into it (his section 14). None of this belongs to the conversation itself.
 */
export function useInboxArrange(activeId: string | null) {
  const queryClient = useQueryClient();
  const arrange = useMutation({
    mutationFn: ({ id, pinned, archived }: { id: string; pinned?: boolean; archived?: boolean }) =>
      (archived === undefined ? queries.dmPin(id, pinned!) : queries.dmArchive(id, archived)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dm-list'] });
      void queryClient.invalidateQueries({ queryKey: ['dm-count'] });
    },
  });
  const attach = useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const uploaded = await queries.dmUpload(id, file);
      return queries.dmSend(id, '', undefined, uploaded.id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dm-messages', activeId] });
      void queryClient.invalidateQueries({ queryKey: ['dm-list'] });
    },
  });
  const sticker = useMutation({
    mutationFn: ({ id, stickerId }: { id: string; stickerId: string }) => queries.dmSendSticker(id, stickerId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dm-messages', activeId] });
      void queryClient.invalidateQueries({ queryKey: ['dm-list'] });
    },
  });
  return { arrange, attach, sticker };
}
