import { fieldKindForLabel, uniqueKey, keyForLabel, labelFor } from './pdf-field-types.js';
import type { TextRun, WritingLine, DrawnBox, PdfField } from './pdf-field-types.js';

export function classifyFlatForm(runs: TextRun[], lines: WritingLine[], boxes: DrawnBox[]): PdfField[] {
  const fields: PdfField[] = [];
  const used = new Set<string>();
  const push = (f: Omit<PdfField, 'key' | 'kind'> & { label: string }) => {
    const kind = f.source === 'checkbox' ? 'checkbox' : fieldKindForLabel(f.label);
    fields.push({
      ...f,
      kind,
      key: uniqueKey(keyForLabel(f.label, `field_${fields.length + 1}`), used),
      ...(kind === 'signature' ? { roleCode: null } : {}),
    });
  };

  for (const box of boxes) {
    const nearSquare = box.width >= 6 && box.width <= 22 && Math.abs(box.width - box.height) <= 5;
    if (nearSquare) {
      const right = runs
        .filter((r) => r.page === box.page && Math.abs(r.y - box.y) <= 8 && r.x > box.x + box.width)
        .sort((a, b) => a.x - b.x)[0];
      push({ label: right?.text.trim() ?? 'Checkbox', page: box.page, x: box.x, y: box.y, width: box.width, height: box.height, source: 'checkbox' });
      continue;
    }
    if (box.width < 40 || box.height < 12 || box.height > 220) continue;
    const holdsBox = boxes.some(
      (o) => o !== box && o.page === box.page && o.x >= box.x && o.y >= box.y && o.x + o.width <= box.x + box.width && o.y + o.height <= box.y + box.height,
    );
    if (holdsBox) continue;
    const printedInside = runs.some(
      (r) => r.page === box.page && r.text.trim() && !/^_+$/.test(r.text.trim()) && r.x >= box.x && r.x <= box.x + box.width && r.y >= box.y && r.y <= box.y + box.height,
    );
    if (printedInside) continue;
    push({ label: labelFor(box, runs), page: box.page, x: box.x, y: box.y, width: box.width, height: box.height, source: 'box' });
  }

  for (const line of lines) {
    if (line.width < 36) continue;
    // A line that is a box's bottom edge is already a field.
    const boxEdge = fields.some((f) => f.page === line.page && Math.abs(f.y - line.y) <= 3 && line.x >= f.x - 3 && line.x <= f.x + f.width);
    if (boxEdge) continue;
    const label = labelFor(line, runs);
    push({ label, page: line.page, x: line.x, y: line.y, width: line.width, height: 16, source: 'line' });
  }

  return fields.sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
}
