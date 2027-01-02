/** How long a node has been running, in the largest two units that read at a glance. */
export function elapsedText(ms: number, unit: (key: 'd' | 'h' | 'm' | 's', n: number) => string): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (days > 0) return `${unit('d', days)} ${unit('h', hours)}`;
  if (hours > 0) return `${unit('h', hours)} ${unit('m', minutes)}`;
  if (minutes > 0) return `${unit('m', minutes)} ${unit('s', seconds)}`;
  return unit('s', seconds);
}
