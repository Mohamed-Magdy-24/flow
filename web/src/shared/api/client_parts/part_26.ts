import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { ApiError } from './part_0';
import { fetchRead } from './part_24';

export async function downloadFile(path: string, fileName: string): Promise<void> {
  const res = await fetchRead(path);
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: { code: string } } | null;
    throw new ApiError(res.status, data?.error?.code ?? 'unknown');
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
