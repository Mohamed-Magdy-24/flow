import { Readable } from 'node:stream';

/**
 * Reads the first `bytes` of a stream without losing any of it. Returns the head (fewer bytes when the stream
 * is shorter) and a stream that yields the whole content again, so it can still be stored in full.
 */
export async function peekHead(source: Readable, bytes: number): Promise<{ head: Buffer; stream: Readable }> {
  const iterator = source[Symbol.asyncIterator]();
  const parts: Buffer[] = [];
  let size = 0;
  while (size < bytes) {
    const next = await iterator.next();
    if (next.done) break;
    const chunk = Buffer.isBuffer(next.value) ? next.value : Buffer.from(next.value as string);
    parts.push(chunk);
    size += chunk.length;
  }
  async function* replay(): AsyncGenerator<Buffer> {
    for (const part of parts) yield part;
    for (;;) {
      const next = await iterator.next();
      if (next.done) return;
      yield Buffer.isBuffer(next.value) ? next.value : Buffer.from(next.value as string);
    }
  }
  return { head: Buffer.concat(parts).subarray(0, bytes), stream: Readable.from(replay(), { objectMode: false }) };
}
