import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import QRCode from 'qrcode-generator';
import { optionName } from '../../../domain/form-schema.js';
import { formatAmountText } from '../../../domain/locale.js';
import { amountInWords } from '../../../domain/amount-words.js';
import { placementAnchorFor } from '../../../domain/paper-form.js';
import { L, dayRun, esc, dateRun, runOf, execFileAsync } from './voucher-data-and-escaping.js';
import type { VoucherData } from './voucher-data-and-escaping.js';

export function renderVoucherHtml(d: VoucherData, lang: 'en' | 'ar', link: string): string {
  const t = L[lang];
  const qr = QRCode(0, 'M');
  qr.addData(link);
  qr.make();
  const qrSvg = qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const decided = d.steps.filter((s) => s.decision);
  const roleOf = (n: number) => d.workflowSteps.find((w) => w.stepNo === n)?.roleCode ?? '';
  // Positions and decisions print in the sheet's language, the same words the screen uses.
  const roleNameOf = (code: string) => d.roleNames[code]?.[lang] ?? code;
  const decisionOf = (code: string | null) => (code === 'approved' ? t.approved : code === 'returned' ? t.returned : code ?? '');
  // A field prints its own label in the sheet's language. The stored key is a fallback for a field the
  // type no longer declares, never the first choice.
  const labelOf = (key: string): string => {
    const field = d.fields?.find((f) => f.key === key);
    if (!field) return key;
    return (lang === 'ar' ? field.labelAr ?? field.labelEn : field.labelEn ?? field.labelAr) ?? key;
  };
  // A configured option prints its name, never the stored token: "cash" is not a word a supplier reads,
  // and it is Latin in an Arabic document. An option nobody has named prints a dash, which says there is
  // no word for it rather than quietly leaking the internal value.
  const valueOf = (key: string, v: unknown): string => {
    const field = d.fields?.find((f) => f.key === key);
    // A date-typed field is a day the person picked, so the sheet writes it as a day. The stored value is
    // an ISO string, and a supplier reading 2026-12-31 beside a formatted 14/12/2026 is the same defect as
    // two numeral systems: one sheet, two ways of writing a date.
    if (field?.type === 'date' && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return dayRun(v, lang);
    if (!field?.options?.length || typeof v !== 'string') return esc(String(v));
    return esc(optionName(v, lang) ?? '—');
  };
  // A value that already carries its own markup (the isolated date run) is printed as it is.
  const cellOf = (text: string): string => (text.startsWith('<span') ? text : esc(text));
  const anchorOf = (sig: (typeof d.signatures)[number]): string =>
    placementAnchorFor(d.signaturePlacements ?? [], { userId: sig.signerUserId ?? null, roleCode: sig.signerRoleCode });
  const placedAt = (anchor: string): string =>
    d.signatures
      .filter((sig) => anchorOf(sig) === anchor)
      .map((sig) => {
        const who = [sig.signerName, sig.signerPublicId].filter(Boolean).join(' · ');
        return `<figure class="sigbox sigbox--placed"><img class="sig" src="${esc(sig.dataUrl)}" alt="${esc(who)}"><figcaption>${esc(who)}</figcaption></figure>`;
      })
      .join('');
  // A signature anchored to a field prints beside that field even when the field was left
  // empty: the row is added for the mark, so a configured placement can never make a
  // signature vanish from the sheet by suppressing it in the approvals table as well.
  const anchoredFields = [...new Set(d.signatures.map((sig) => anchorOf(sig)))]
    .filter((anchor) => !['header', 'footer', 'approvals'].includes(anchor) && !(anchor in d.payload));
  const rowKeys = [...Object.keys(d.payload), ...anchoredFields];
  const rows = rowKeys
    .map((k) => `<tr><th>${esc(labelOf(k))}</th><td>${k in d.payload ? cellOf(valueOf(k, d.payload[k])) : ''}${placedAt(k)}</td></tr>`)
    .join('');
  // An anchor naming nothing on this sheet any more (the field was removed from the type
  // after the placement was configured) still prints its mark, at the foot of the approvals.
  const orphaned = d.signatures.filter(
    (sig) => !['header', 'footer', 'approvals', ...rowKeys].includes(anchorOf(sig)),
  );
  const orphanMarks = orphaned
    .map((sig) => {
      const who = [sig.signerName, sig.signerPublicId].filter(Boolean).join(' · ');
      return `<figure class="sigbox sigbox--placed"><img class="sig" src="${esc(sig.dataUrl)}" alt="${esc(who)}"><figcaption>${esc(who)}</figcaption></figure>`;
    })
    .join('');
  const signatureOf = (stepNo: number, revision: number) => d.signatures.find((s) => s.stepNo === stepNo && s.revision === revision) ?? null;
  const stamps = decided
    .map((s) => {
      const signature = signatureOf(s.step_no, s.revision);
      // The mark carries whose signature it is: name, Flow ID, printed under the picture.
      const firstOf = (...values: (string | null | undefined)[]) => values.find((v) => typeof v === 'string' && v.trim() !== '') ?? '';
      const who = [firstOf(signature?.signerName, s.signer_name, s.assignee_name), firstOf(signature?.signerPublicId, s.signer_public_id)].filter(Boolean).join(' · ');
      const mark = signature && anchorOf(signature) === 'approvals'
        ? `<figure class="sigbox"><img class="sig" src="${esc(signature.dataUrl)}" alt="${esc(who)}"><figcaption>${esc(who)}</figcaption></figure>`
        : '';
      return `<tr><td>${s.step_no}</td><td>${esc(roleNameOf(roleOf(s.step_no)))}</td><td>${esc(s.assignee_name ?? '')}</td><td>${esc(decisionOf(s.decision))}</td><td>${s.decided_at ? dateRun(s.decided_at, lang) : ''}</td><td>${mark}</td></tr>`;
    })
    .join('');
  const pay = d.payment
    ? `<tr><th>${t.paid}</th><td>${esc(d.payment.reference)}</td></tr><tr><th>${t.paidBy}</th><td>${esc(d.payment.paidByName)}</td></tr><tr><th>${t.paidAt}</th><td>${dateRun(d.payment.paidAt, lang)}</td></tr>${d.payment.note ? `<tr><th>${t.note}</th><td>${esc(d.payment.note)}</td></tr>` : ''}`
    : '';
  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<style>
  @page { size: A4; margin: 18mm; }
  body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; color: #111; font-size: 12px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 10px; }
  .brand { font-size: 22px; font-weight: 800; }
  .num { font-size: 16px; font-weight: 700; margin-top: 4px; }
  .type { color: #444; }
  .qr { width: 88px; height: 88px; }
  .qr svg { width: 88px; height: 88px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th, td { border: 1px solid #bbb; padding: 6px 8px; text-align: ${lang === 'ar' ? 'right' : 'left'}; vertical-align: top; }
  th { background: #f2f2f2; width: 30%; font-weight: 600; }
  h2 { font-size: 14px; margin: 18px 0 0; }
  .foot { margin-top: 24px; color: #666; font-size: 10px; display: flex; justify-content: space-between; }
  .sig { max-width: 120px; max-height: 48px; }
  .sigbox { margin: 0; }
  .sigbox figcaption { font-size: 9px; color: #333; margin-top: 2px; }
  .sigbox--placed { display: inline-block; margin-inline-start: 12px; vertical-align: middle; }
  .sigrow { display: flex; gap: 24px; flex-wrap: wrap; margin-top: 8px; }
</style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">Flow — ${t.voucher}</div>
      <div class="num">${esc(d.number ?? `${t.doc} ${d.id.slice(0, 8)}`)}</div>
      <div class="type">${esc(d.typeName)} (${esc(d.typeCode)}) · ${t.factory}: ${esc(d.siteCode)}</div>
    </div>
    <div class="qr">${qrSvg}</div>
  </div>
  ${placedAt('header') ? `<div class="sigrow">${placedAt('header')}</div>` : ''}
  <table>
    <tr><th>${t.statusLabel}</th><td>${esc(d.statusName)}</td></tr>
    <tr><th>${t.summary}</th><td>${esc(d.summary)}</td></tr>
    ${d.amount != null ? `<tr><th>${t.amount}</th><td>${runOf(formatAmountText(d.amount, d.currency, lang))}</td></tr>` : ''}
    ${amountInWords(d.amount, d.currency) ? `<tr><th>${lang === 'ar' ? 'المبلغ بالحروف' : 'Amount in words'}</th><td>${esc(amountInWords(d.amount, d.currency)![lang])}</td></tr>` : ''}
    <tr><th>${t.createdBy}</th><td>${esc(d.creatorName)}</td></tr>
    <tr><th>${t.revision}</th><td>${d.revision}</td></tr>
    ${rows}
    ${pay}
  </table>
  <h2>${t.approvals}</h2>
  <table>
    <tr><th>${t.stage}</th><th>${t.role}</th><th>${t.decidedBy}</th><th>${t.decision}</th><th>${t.at}</th><th>${t.signature}</th></tr>
    ${stamps || `<tr><td colspan="6">${t.pending}</td></tr>`}
  </table>
  ${orphanMarks ? `<div class="sigrow">${orphanMarks}</div>` : ''}
  ${placedAt('footer') ? `<div class="sigrow">${placedAt('footer')}</div>` : ''}
  <div class="foot"><span>${t.generated}</span><span>${esc(link)}</span></div>
</body>
</html>`;
}

export async function htmlToPdf(html: string, chromePath: string, options: { noSandbox?: boolean } = {}): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), 'flow-pdf-'));
  try {
    const htmlPath = join(dir, 'voucher.html');
    const pdfPath = join(dir, 'voucher.pdf');
    await writeFile(htmlPath, html, 'utf8');
    const sandbox = options.noSandbox ? ['--no-sandbox'] : [];
    await execFileAsync(chromePath, ['--headless=new', ...sandbox, '--disable-gpu', '--disable-dev-shm-usage', '--no-pdf-header-footer', `--print-to-pdf=${pdfPath}`, `file://${htmlPath}`], { timeout: 60_000 });
    return await readFile(pdfPath);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
