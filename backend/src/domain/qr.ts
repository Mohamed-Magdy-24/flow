import QRCode from 'qrcode-generator';

/**
 * A text as QR module rows ('1' dark, '0' light), for the screens that show a code to scan. This
 * lives on its own because it is not part of any one feature: the paper extras show one, and the
 * second factor no longer does.
 */
export function qrModules(text: string): string[] {
  const qr = QRCode(0, 'M');
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const rows: string[] = [];
  for (let row = 0; row < count; row += 1) {
    let line = '';
    for (let col = 0; col < count; col += 1) line += qr.isDark(row, col) ? '1' : '0';
    rows.push(line);
  }
  return rows;
}
