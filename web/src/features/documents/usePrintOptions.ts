import { useCallback, useState } from 'react';

/** The parts of the sheet a person may print, and the paper it comes out on (his section 15). */
export type PrintPart = 'header' | 'details' | 'fields' | 'approvals' | 'signatures' | 'footer';
export type PaperSize = 'A4' | 'A5';

export const PRINT_PARTS: PrintPart[] = ['header', 'details', 'fields', 'approvals', 'signatures', 'footer'];

const allOn = (): Record<PrintPart, boolean> =>
  PRINT_PARTS.reduce((acc, part) => ({ ...acc, [part]: true }), {} as Record<PrintPart, boolean>);

/**
 * "The normal user selects the parts he will print freely, at the size of the paper on the Epson
 * machine and in its correct place" (his section 15). Everything is on to start with, so printing
 * without touching the choices is the whole sheet.
 */
export function usePrintOptions() {
  const [parts, setParts] = useState<Record<PrintPart, boolean>>(allOn);
  const [paper, setPaper] = useState<PaperSize>('A4');
  const toggle = useCallback((part: PrintPart, on: boolean) => {
    setParts((current) => ({ ...current, [part]: on }));
  }, []);
  return { parts, toggle, paper, setPaper };
}
