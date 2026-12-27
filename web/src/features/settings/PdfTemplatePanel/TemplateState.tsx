import '.././PdfTemplatePanel.css';
import { PdfField } from './PdfField';

export interface TemplateState {
  fileName: string | null;
  fields: PdfField[];
  printOffsetX: number;
  printOffsetY: number;
  kind?: 'acroform' | 'flat' | 'scan';
  ocr?: boolean;
  pages?: { width: number; height: number }[];
}
