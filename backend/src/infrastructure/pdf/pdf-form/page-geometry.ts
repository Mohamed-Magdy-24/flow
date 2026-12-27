import { type DrawnBox, type TextRun, type WritingLine } from '../../../domain/pdf-form.js';
import { IDENTITY, multiply, apply, tokenize, hexText } from './content-stream-tokens.js';
import type { PageGeometry, Matrix, Token } from './content-stream-tokens.js';

export function pageGeometry(content: string, page: number): PageGeometry {
  const runs: TextRun[] = [];
  const lines: WritingLine[] = [];
  const boxes: DrawnBox[] = [];
  let ctm: Matrix = [...IDENTITY];
  const stack: Matrix[] = [];
  let textMatrix: Matrix = [...IDENTITY];
  let lineMatrix: Matrix = [...IDENTITY];
  let fontSize = 10;
  let path: [number, number][] = [];
  let operands: Token[] = [];
  let arrayDepth = 0;
  let arrayStrings: string[] = [];

  const nums = (): number[] => operands.filter((t) => t.kind === 'number').map((t) => Number(t.value));
  const showText = (text: string) => {
    if (!text) return;
    const m = multiply(textMatrix, ctm);
    const [x, y] = apply(m, 0, 0);
    runs.push({ page, text, x, y, size: fontSize });
    if (/_{3,}/.test(text)) {
      // A typed underscore run is a writing line; its width follows the glyph advance.
      const start = text.indexOf('_');
      const underscores = text.match(/_+/g)!.reduce((a, b) => (b.length > a.length ? b : a));
      lines.push({ page, x: x + start * fontSize * 0.55, y, width: underscores.length * fontSize * 0.55 });
    }
    textMatrix = multiply([1, 0, 0, 1, text.length * fontSize * 0.5, 0], textMatrix);
  };

  for (const token of tokenize(content)) {
    if (token.kind === 'arrayStart') { arrayDepth++; arrayStrings = []; continue; }
    if (token.kind === 'arrayEnd') {
      arrayDepth--;
      if (arrayDepth === 0) operands.push({ kind: 'string', value: arrayStrings.join('') });
      continue;
    }
    if (arrayDepth > 0) {
      if (token.kind === 'string') arrayStrings.push(token.value);
      if (token.kind === 'hex') arrayStrings.push(hexText(token.value));
      continue;
    }
    if (token.kind !== 'op') { operands.push(token); continue; }
    const op = token.value;
    const n = nums();
    switch (op) {
      case 'q': stack.push([...ctm]); break;
      case 'Q': ctm = stack.pop() ?? [...IDENTITY]; break;
      case 'cm': if (n.length >= 6) ctm = multiply(n.slice(0, 6) as Matrix, ctm); break;
      case 'BT': textMatrix = [...IDENTITY]; lineMatrix = [...IDENTITY]; break;
      case 'Tf': if (n.length >= 1) fontSize = n[n.length - 1]!; break;
      case 'Tm': if (n.length >= 6) { textMatrix = n.slice(0, 6) as Matrix; lineMatrix = [...textMatrix]; } break;
      case 'Td': case 'TD':
        if (n.length >= 2) {
          lineMatrix = multiply([1, 0, 0, 1, n[0]!, n[1]!], lineMatrix);
          textMatrix = [...lineMatrix];
        }
        break;
      case 'Tj': case "'": case '"': {
        const s = [...operands].reverse().find((t) => t.kind === 'string' || t.kind === 'hex');
        if (s) showText(s.kind === 'hex' ? hexText(s.value) : s.value);
        break;
      }
      case 'TJ': {
        const s = [...operands].reverse().find((t) => t.kind === 'string');
        if (s) showText(s.value);
        break;
      }
      case 'm': if (n.length >= 2) path = [apply(ctm, n[0]!, n[1]!)]; break;
      case 'l': if (n.length >= 2) path.push(apply(ctm, n[0]!, n[1]!)); break;
      case 're':
        if (n.length >= 4) {
          const [x, y] = apply(ctm, n[0]!, n[1]!);
          const [x2, y2] = apply(ctm, n[0]! + n[2]!, n[1]! + n[3]!);
          boxes.push({ page, x: Math.min(x, x2), y: Math.min(y, y2), width: Math.abs(x2 - x), height: Math.abs(y2 - y) });
        }
        break;
      case 'h': if (path.length > 0) path.push(path[0]!); break;
      case 'S': case 's': case 'f': case 'f*': case 'B': case 'b': {
        // A closed path of straight segments is a drawn rectangle (how generators draw boxes).
        if (path.length >= 4) {
          const xs = path.map((pt) => pt[0]);
          const ys = path.map((pt) => pt[1]);
          const width = Math.max(...xs) - Math.min(...xs);
          const height = Math.max(...ys) - Math.min(...ys);
          const closed = Math.abs(path[0]![0] - path[path.length - 1]![0]) <= 1 && Math.abs(path[0]![1] - path[path.length - 1]![1]) <= 1;
          if (closed && width >= 5 && height >= 5) {
            boxes.push({ page, x: Math.min(...xs), y: Math.min(...ys), width, height });
            path = [];
            break;
          }
        }
        for (let i = 1; i < path.length; i++) {
          const [x1, y1] = path[i - 1]!;
          const [x2, y2] = path[i]!;
          if (Math.abs(y2 - y1) <= 1.5 && Math.abs(x2 - x1) >= 20) {
            lines.push({ page, x: Math.min(x1, x2), y: y1, width: Math.abs(x2 - x1) });
          }
        }
        path = [];
        break;
      }
      case 'n': path = []; break;
      default: break;
    }
    operands = [];
  }
  // Thin filled rectangles are writing lines drawn as fills.
  for (const box of boxes) {
    if (box.height <= 2 && box.width >= 30) lines.push({ page: box.page, x: box.x, y: box.y, width: box.width });
  }
  return { runs, lines, boxes: boxes.filter((b) => b.height > 2) };
}
