

import '../ApprovalsPage.css';

export function fmtAge(hours: number): string {
  if (hours < 1) return '<1h';
  if (hours < 48) return `${Math.floor(hours)}h`;
  return `${Math.floor(hours / 24)}d`;
}
