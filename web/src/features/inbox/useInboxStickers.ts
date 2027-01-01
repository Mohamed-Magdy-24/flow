import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queries } from '../../shared/api/queries';
import { makeSticker } from './makeSticker';

/**
 * A person's own stickers (his section 14: "create stickers"): make one from a picture, take one out of
 * the set. The set belongs to the person, so it is the same in every chat.
 */
export function useInboxStickers() {
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['dm-stickers'] });
  const list = useQuery({ queryKey: ['dm-stickers'], queryFn: () => queries.dmStickers(), staleTime: 60_000 });
  const create = useMutation({ mutationFn: async (file: File) => queries.dmStickerCreate(await makeSticker(file)), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: string) => queries.dmStickerRemove(id), onSuccess: refresh });
  return { list, create, remove };
}
