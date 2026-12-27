import { fetchRead } from './FetchRead';

export async function fetchBlobUrl(path: string): Promise<string | null> {
  let res: Response;
  try {
    res = await fetchRead(path);
  } catch {
    return null;
  }
  if (!res.ok) return null;
  return URL.createObjectURL(await res.blob());
}
