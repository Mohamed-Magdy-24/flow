import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { parseXlsxTable, XlsxImportError } from '../../src/application/productivity/xlsx-import.js';
import { toXlsx } from '../../src/application/productivity/tabular-export.js';
import { parseCsvUsers } from '../../src/domain/csv-import.js';

/** A zip the way Excel writes one: deflated parts, central directory. */
function zip(parts: { name: string; data: string }[]): Buffer {
  const chunks: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const part of parts) {
    const name = Buffer.from(part.name, 'utf8');
    const raw = Buffer.from(part.data, 'utf8');
    const deflated = deflateRawSync(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(deflated.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    chunks.push(local, name, deflated);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(20, 4);
    dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(8, 10);
    dir.writeUInt32LE(deflated.length, 20);
    dir.writeUInt32LE(raw.length, 24);
    dir.writeUInt16LE(name.length, 28);
    dir.writeUInt32LE(offset, 42);
    central.push(dir, name);
    offset += 30 + name.length + deflated.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(parts.length, 8);
  end.writeUInt16LE(parts.length, 10);
  end.writeUInt32LE(central.reduce((sum, b) => sum + b.length, 0), 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, ...central, end]);
}

const workbook = (sheetTarget: string) => [
  {
    name: 'xl/workbook.xml',
    data: `<?xml version="1.0"?><workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Import" sheetId="1" r:id="rId7"/></sheets></workbook>`,
  },
  {
    name: 'xl/_rels/workbook.xml.rels',
    data: `<?xml version="1.0"?><Relationships><Relationship Id="rId7" Type="worksheet" Target="${sheetTarget}"/></Relationships>`,
  },
];

describe('xlsx import reader', () => {
  it('round-trips the exporter (inline strings, stored zip)', () => {
    const bytes = toXlsx({
      title: 'Users',
      headers: ['email', 'full_name', 'amount'],
      rows: [['sara@flow.test', 'سارة & <b>', 1250.5], ['omar@flow.test', 'Omar', null]],
    });
    expect(parseXlsxTable(bytes)).toEqual([
      ['email', 'full_name', 'amount'],
      ['sara@flow.test', 'سارة & <b>', '1250.5'],
      ['omar@flow.test', 'Omar'],
    ]);
  });

  it('reads an Excel-style file: shared strings, sparse cells, formula cache, boolean', () => {
    const bytes = zip([
      ...workbook('worksheets/sheet2.xml'),
      {
        name: 'xl/sharedStrings.xml',
        data: '<sst><si><t>email</t></si><si><r><t>full_</t></r><r><t>name</t></r></si>'
          + '<si><t>sara@flow.test</t></si><si><t>Sara &amp; Co &#8212; BNF</t></si></sst>',
      },
      {
        name: 'xl/worksheets/sheet2.xml',
        data: '<worksheet><sheetData>'
          + '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="D1" t="inlineStr"><is><t>locale</t></is></c></row>'
          + '<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="s"><v>3</v></c><c r="D2" t="str"><f>LOWER("EN")</f><v>en</v></c></row>'
          + '<row r="3"/>'
          + '<row r="4"><c r="A4" t="inlineStr"><is><t>omar@flow.test</t></is></c><c r="B4" t="b"><v>1</v></c><c r="C4"><v>42</v></c></row>'
          + '</sheetData></worksheet>',
      },
    ]);
    const table = parseXlsxTable(bytes);
    expect(table).toEqual([
      ['email', 'full_name', '', 'locale'],
      ['sara@flow.test', 'Sara & Co — BNF', '', 'en'],
      ['omar@flow.test', 'TRUE', '42'],
    ]);
    // The table lands in the same validation the CSV path uses.
    const parsed = parseCsvUsers([table[0]!, table[1]!]);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({ email: 'sara@flow.test', locale: 'en' });
  });

  it('refuses non-xlsx, worksheet-less and oversized-column files by name', () => {
    expect(() => parseXlsxTable(Buffer.from('email,full_name\nsara@flow.test,Sara'))).toThrow(XlsxImportError);
    expect(() => parseXlsxTable(zip([{ name: 'xl/workbook.xml', data: '<workbook/>' }])))
      .toThrow(/no worksheet/);
    const wide = zip([{
      name: 'xl/worksheets/sheet1.xml',
      data: '<worksheet><sheetData><row><c r="ZZ1" t="inlineStr"><is><t>x</t></is></c></row></sheetData></worksheet>',
    }]);
    expect(() => parseXlsxTable(wide)).toThrow(/columns/);
    const badShared = zip([{
      name: 'xl/worksheets/sheet1.xml',
      data: '<worksheet><sheetData><row><c r="A1" t="s"><v>9</v></c></row></sheetData></worksheet>',
    }]);
    expect(() => parseXlsxTable(badShared)).toThrow(XlsxImportError);
  });

  it('caps unpacked size before inflating (zip bomb)', () => {
    const bomb = zip([{
      name: 'xl/worksheets/sheet1.xml',
      data: `<worksheet><sheetData>${'<row><c><v>1</v></c></row>'.repeat(300_000)}</sheetData></worksheet>`,
    }]);
    expect(bomb.length).toBeLessThan(200_000);
    expect(() => parseXlsxTable(bomb)).toThrow(/too large when unpacked/);
  });
});
