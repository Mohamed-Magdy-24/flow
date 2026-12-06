/**
 * Decides whether a live-update handshake may proceed based on its Origin header.
 * A missing Origin is allowed unless the deployment requires one; a present Origin must be in the allowed list.
 */
export function originAllowed(origin: string | undefined, allowedOrigins: readonly string[], requireOrigin: boolean): boolean {
  if (!origin) return !requireOrigin;
  return allowedOrigins.includes(origin);
}
