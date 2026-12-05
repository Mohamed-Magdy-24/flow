/** Anything that can take a response header (a Fastify reply in production). */
type HeaderSink = { header(name: string, value: string): unknown };

/**
 * Headers for a stored file download. The stored type is not trusted: the browser is told to save the bytes
 * (octet-stream + nosniff), so an uploaded HTML or SVG file is never rendered on the app's origin.
 * The web app downloads through a blob and a save link, so this does not change what members see.
 */
export function setDownloadHeaders(reply: HeaderSink, fileName: string, sha256: string): void {
  reply.header('content-type', 'application/octet-stream');
  reply.header('x-content-type-options', 'nosniff');
  reply.header('content-disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  reply.header('x-content-sha256', sha256);
}

/** Longest stem kept inside a quoted Content-Disposition filename. */
const DOWNLOAD_STEM_MAX = 120;

/** A file name stem that is safe inside a quoted Content-Disposition filename: letters, digits, dot, dash, underscore. */
export function safeDownloadStem(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9._-]/g, '_').replace(/^\.+/, '').slice(0, DOWNLOAD_STEM_MAX);
  return cleaned.length > 0 ? cleaned : 'document';
}
