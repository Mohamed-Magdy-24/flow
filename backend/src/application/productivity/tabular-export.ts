import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/** One rectangular table: a header row plus data rows of plain cell values. */
export interface TableData {
  title: string;
  headers: readonly string[];
  rows: readonly (readonly (string | number | null)[])[];
}

const FORMULA_START = /^[=+\-@\t\r]/;

/** CSV cell: quoted when needed, and formula-leading text is neutralised for Excel. */
export function csvCell(value: string | number | null): string {
  if (value === null) return '';
  let text = String(value);
  if (typeof value === 'string' && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** UTF-8 BOM so Excel opens Arabic text correctly instead of mojibake. */
export function toCsv(table: TableData): Buffer {
  const lines = [table.headers, ...table.rows].map((row) => row.map(csvCell).join(','));
  return Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(data: Buffer): number {
  let state = 0xffffffff;
  for (const b of data) state = CRC_TABLE[(state ^ b) & 0xff]! ^ (state >>> 8);
  return (state ^ 0xffffffff) >>> 0;
}

/** Store-only (uncompressed) zip, enough for the small XML parts of an .xlsx. */
function zipStore(entries: readonly { name: string; data: Buffer }[]): Buffer {
  const chunks: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const crc = crc32(entry.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt32LE(0x21, 10); // fixed 1980-01-01
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(entry.data.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    chunks.push(local, name, entry.data);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(20, 4);
    dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(0x0800, 8);
    dir.writeUInt32LE(0x21, 12);
    dir.writeUInt32LE(crc, 16);
    dir.writeUInt32LE(entry.data.length, 20);
    dir.writeUInt32LE(entry.data.length, 24);
    dir.writeUInt16LE(name.length, 28);
    dir.writeUInt32LE(offset, 42);
    central.push(dir, name);
    offset += 30 + name.length + entry.data.length;
  }
  const end = Buffer.alloc(22);
  const centralSize = central.reduce((sum, b) => sum + b.length, 0);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, ...central, end]);
}

const xmlEscape = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const columnRef = (index: number): string => {
  let ref = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) ref = String.fromCharCode(65 + ((n - 1) % 26)) + ref;
  return ref;
};

/** A real .xlsx (Office Open XML) with inline strings and numeric cells, no extra dependency. */
export function toXlsx(table: TableData): Buffer {
  const sheetRows = [table.headers, ...table.rows].map((row, r) => {
    const cells = row.map((value, c) => {
      if (value === null) return '';
      const ref = `${columnRef(c)}${r + 1}`;
      return typeof value === 'number' && Number.isFinite(value)
        ? `<c r="${ref}"><v>${value}</v></c>`
        : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(String(value))}</t></is></c>`;
    });
    return `<row r="${r + 1}">${cells.join('')}</row>`;
  });
  const parts: { name: string; data: Buffer }[] = [
    {
      name: '[Content_Types].xml',
      data: Buffer.from(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
      ),
    },
    {
      name: '_rels/.rels',
      data: Buffer.from(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      ),
    },
    {
      name: 'xl/workbook.xml',
      data: Buffer.from(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
          'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          `<sheets><sheet name="${xmlEscape(table.title.slice(0, 31) || 'Report')}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ),
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: Buffer.from(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
      ),
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      data: Buffer.from(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows.join('')}</sheetData></worksheet>`,
      ),
    },
  ];
  return zipStore(parts);
}

/** Latin-1-safe text for the standard PDF font; other scripts keep their digits/punctuation. */
const pdfText = (value: string | number | null): string =>
  value === null ? '' : String(value).replace(/[^\x20-\x7E]/g, '?').slice(0, 48);

/** A paginated landscape PDF table. Arabic names are exact in CSV/XLSX; PDF uses the standard font. */
export async function toPdf(table: TableData): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const width = 842;
  const height = 595;
  const margin = 36;
  const colWidth = (width - margin * 2) / Math.max(1, table.headers.length);
  let page = doc.addPage([width, height]);
  let y = height - margin;
  const drawRow = (row: readonly (string | number | null)[], isHeader: boolean): void => {
    if (y < margin + 14) {
      page = doc.addPage([width, height]);
      y = height - margin;
    }
    row.forEach((value, i) => {
      page.drawText(pdfText(value), {
        x: margin + i * colWidth,
        y,
        size: isHeader ? 9 : 8,
        font: isHeader ? bold : font,
        color: rgb(0.1, 0.1, 0.1),
        maxWidth: colWidth - 4,
      });
    });
    y -= isHeader ? 18 : 14;
  };
  page.drawText(pdfText(table.title), { x: margin, y, size: 14, font: bold });
  y -= 24;
  drawRow(table.headers, true);
  for (const row of table.rows) drawRow(row, false);
  return Buffer.from(await doc.save());
}
