import '.././PdfTemplatePanel.css';

export interface PdfField {
  key: string;
  label: string;
  kind: 'text' | 'number' | 'date' | 'checkbox' | 'signature';
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  source: 'acroform' | 'line' | 'box' | 'checkbox' | 'ocr';
  /** OCR proposals: how sure the scan reading is, 0..1. */
  confidence?: number;
  /** Rectangle normalized to the page (0..1, origin top-left), for the preview overlay. */
  norm?: { x: number; y: number; width: number; height: number };
  roleCode?: string | null;
  acroName?: string;
}
