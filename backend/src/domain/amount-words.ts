/**
 * Amount in words (#52): the tafqeet a voucher prints beside the figures, in Arabic and English.
 * Pure and total: a malformed or negative amount yields null, never invented words, so a caller
 * prints the figures alone instead of a wrong sentence on a financial paper.
 */

const EN_ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const EN_SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function enBelow1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) parts.push(`${EN_ONES[Math.floor(n / 100)]!} hundred`);
  const rest = n % 100;
  if (rest >= 20) parts.push(EN_TENS[Math.floor(rest / 10)] + (rest % 10 ? `-${EN_ONES[rest % 10]}` : ''));
  else if (rest > 0) parts.push(EN_ONES[rest]!);
  return parts.join(' ');
}

export function amountWordsEn(value: number): string | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const whole = Math.floor(value);
  if (whole >= 1e15) return null;
  if (whole === 0) return 'zero';
  const groups: string[] = [];
  let rest = whole;
  for (let scale = 0; rest > 0; scale += 1) {
    const group = rest % 1000;
    if (group > 0) groups.unshift(enBelow1000(group) + (EN_SCALES[scale] ? ` ${EN_SCALES[scale]}` : ''));
    rest = Math.floor(rest / 1000);
  }
  return groups.join(' ');
}

const AR_ONES = ['صفر', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة',
  'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const AR_TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const AR_HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
/** [singular, dual, 3–10 plural, 11+ form] per thousand-group scale. */
const AR_SCALES: [string, string, string, string][] = [
  ['', '', '', ''],
  ['ألف', 'ألفان', 'آلاف', 'ألفاً'],
  ['مليون', 'مليونان', 'ملايين', 'مليوناً'],
  ['مليار', 'ملياران', 'مليارات', 'ملياراً'],
  ['تريليون', 'تريليونان', 'تريليونات', 'تريليوناً'],
];

function arBelow100(n: number): string {
  if (n < 20) return AR_ONES[n]!;
  const ones = n % 10;
  const tens = AR_TENS[Math.floor(n / 10)]!;
  return ones === 0 ? tens : `${AR_ONES[ones]} و${tens}`;
}

function arBelow1000(n: number): string {
  const hundreds = AR_HUNDREDS[Math.floor(n / 100)]!;
  const rest = n % 100;
  if (!hundreds) return arBelow100(rest);
  return rest === 0 ? hundreds : `${hundreds} و${arBelow100(rest)}`;
}

function arGroup(group: number, scale: number): string {
  if (scale === 0) return arBelow1000(group);
  const [one, two, few, many] = AR_SCALES[scale]!;
  if (group === 1) return one;
  if (group === 2) return two;
  if (group <= 10) return `${arBelow1000(group)} ${few}`;
  return `${arBelow1000(group)} ${many}`;
}

export function amountWordsAr(value: number): string | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const whole = Math.floor(value);
  if (whole >= 1e15) return null;
  if (whole === 0) return 'صفر';
  const groups: string[] = [];
  let rest = whole;
  for (let scale = 0; rest > 0; scale += 1) {
    const group = rest % 1000;
    if (group > 0) groups.unshift(arGroup(group, scale));
    rest = Math.floor(rest / 1000);
  }
  return groups.join(' و');
}

export interface AmountWords { ar: string; en: string }

/**
 * The full printed sentence for an amount string as stored on a paper ("1250.50"), with its
 * currency. The fraction is read as hundredths; EGP names them qirsh, other currencies keep the
 * neutral hundredths wording rather than borrowing another currency's subunit name.
 */
export function amountInWords(amount: string | number | null | undefined, currency?: string | null): AmountWords | null {
  if (amount === null || amount === undefined || amount === '') return null;
  const value = typeof amount === 'number' ? amount : Number(amount);
  const en = amountWordsEn(value);
  const ar = amountWordsAr(value);
  if (en === null || ar === null) return null;
  const cents = Math.round((value - Math.floor(value)) * 100);
  const code = (currency ?? '').trim().toUpperCase();
  const enCurrency = code === 'EGP' ? 'Egyptian pounds' : code || '';
  const arCurrency = code === 'EGP' ? 'جنيهاً مصرياً' : code;
  const enCents = cents > 0 ? ` and ${amountWordsEn(cents)} ${code === 'EGP' ? 'qirsh' : 'hundredths'}` : '';
  const arCents = cents > 0 ? ` و${amountWordsAr(cents)} ${code === 'EGP' ? 'قرشاً' : 'من المائة'}` : '';
  return {
    en: `${en}${enCurrency ? ` ${enCurrency}` : ''}${enCents} only`,
    ar: `فقط ${ar}${arCurrency ? ` ${arCurrency}` : ''}${arCents} لا غير`,
  };
}
