/**
 * The tax subtypes the Egyptian Tax Authority publishes, from its own SDK code table
 * (sdk.invoicing.eta.gov.eg/codes/tax-types). A subtype belongs to one tax type, and the SDK says a
 * subtype may only be used with the type it belongs to, so the list is kept with that reference.
 *
 * The list is a guide, not a gate: a value already on a rate that is not here is still shown and kept, so
 * an authority that adds a subtype cannot make an existing configuration uneditable.
 */
export interface TaxSubtype {
  readonly code: string;
  readonly type: string;
  readonly en: string;
  readonly ar: string;
}

export const TAX_SUBTYPES: readonly TaxSubtype[] = [
  { code: 'V001', type: 'T1', en: 'Export', ar: 'تصدير للخارج' },
  { code: 'V002', type: 'T1', en: 'Export to free areas and other areas', ar: 'تصدير مناطق حرة وأخرى' },
  { code: 'V003', type: 'T1', en: 'Exempted good or service', ar: 'سلعة أو خدمة معفاة' },
  { code: 'V004', type: 'T1', en: 'A non-taxable good or service', ar: 'سلعة أو خدمة غير خاضعة للضريبة' },
  { code: 'V005', type: 'T1', en: 'Exemptions for diplomats, consulates and embassies', ar: 'إعفاءات دبلوماسين والقنصليات والسفارات' },
  { code: 'V006', type: 'T1', en: 'Defence and National security Exemptions', ar: 'إعفاءات الدفاع والأمن القومى' },
  { code: 'V007', type: 'T1', en: 'Agreements exemptions', ar: 'إعفاءات اتفاقيات' },
  { code: 'V008', type: 'T1', en: 'Special Exemptions and other reasons', ar: 'إعفاءات خاصة و أخرى' },
  { code: 'V009', type: 'T1', en: 'General Item sales', ar: 'سلع عامة' },
  { code: 'V010', type: 'T1', en: 'Other Rates', ar: 'نسب ضريبة أخرى' },
  { code: 'Tbl01', type: 'T2', en: 'Table tax (percentage)', ar: 'ضريبه الجدول (نسبيه)' },
  { code: 'Tbl02', type: 'T3', en: 'Table tax (Fixed Amount)', ar: 'ضريبه الجدول (النوعية)' },
  { code: 'W001', type: 'T4', en: 'Contracting', ar: 'المقاولات' },
  { code: 'W002', type: 'T4', en: 'Supplies', ar: 'التوريدات' },
  { code: 'W003', type: 'T4', en: 'Purchases', ar: 'المشتريات' },
  { code: 'W004', type: 'T4', en: 'Services', ar: 'الخدمات' },
  { code: 'W005', type: 'T4', en: 'Sums paid by the cooperative societies for car transportation to their members', ar: 'المبالغ التي تدفعها الجمعيات التعاونية للنقل بالسيارات لأعضائها' },
  { code: 'W006', type: 'T4', en: 'Commission agency and brokerage', ar: 'الوكالة بالعمولة والسمسرة' },
  { code: 'W007', type: 'T4', en: 'Discounts, grants and additional incentives granted by smoke and cement companies', ar: 'الخصومات والمنح والحوافز الاستثنائية التي تمنحها شركات الدخان والأسمنت' },
  { code: 'W008', type: 'T4', en: 'Discounts, grants and commissions granted by petroleum, telecommunications and other companies', ar: 'الخصومات والمنح والعمولات التي تمنحها شركات البترول والاتصالات وغيرها' },
  { code: 'W009', type: 'T4', en: 'Supporting export subsidies', ar: 'مساندة دعم الصادرات' },
  { code: 'W010', type: 'T4', en: 'Professional fees', ar: 'أتعاب مهنية' },
  { code: 'W011', type: 'T4', en: 'Commission and brokerage (article 57)', ar: 'العمولة والسمسرة (م 57)' },
  { code: 'W012', type: 'T4', en: 'Hospitals collecting from doctors', ar: 'تحصيل المستشفيات من الأطباء' },
  { code: 'W013', type: 'T4', en: 'Royalties', ar: 'الاتاوات' },
  { code: 'W014', type: 'T4', en: 'Customs clearance', ar: 'تخليص جمركي' },
  { code: 'W015', type: 'T4', en: 'Exemption', ar: 'إعفاء' },
  { code: 'W016', type: 'T4', en: 'Advance payment', ar: 'دفعات مقدمة' },
  { code: 'ST01', type: 'T5', en: 'Stamping tax (percentage)', ar: 'ضريبه الدمغه (نسبيه)' },
  { code: 'ST02', type: 'T6', en: 'Stamping tax (amount)', ar: 'ضريبه الدمغه (قطعيه)' },
  { code: 'Ent01', type: 'T7', en: 'Entertainment tax (rate)', ar: 'ضريبة الملاهى (نسبة)' },
  { code: 'Ent02', type: 'T7', en: 'Entertainment tax (amount)', ar: 'ضريبة الملاهى (قطعية)' },
  { code: 'RD01', type: 'T8', en: 'Resource development fee (rate)', ar: 'رسم تنميه الموارد (نسبة)' },
  { code: 'RD02', type: 'T8', en: 'Resource development fee (amount)', ar: 'رسم تنميه الموارد (قطعية)' },
  { code: 'SC01', type: 'T9', en: 'Service charges (rate)', ar: 'رسم خدمة (نسبة)' },
  { code: 'SC02', type: 'T9', en: 'Service charges (amount)', ar: 'رسم خدمة (قطعية)' },
  { code: 'Mn01', type: 'T10', en: 'Municipality fees (rate)', ar: 'رسم المحليات (نسبة)' },
  { code: 'Mn02', type: 'T10', en: 'Municipality fees (amount)', ar: 'رسم المحليات (قطعية)' },
  { code: 'MI01', type: 'T11', en: 'Medical insurance fee (rate)', ar: 'رسم التامين الصحى (نسبة)' },
  { code: 'MI02', type: 'T11', en: 'Medical insurance fee (amount)', ar: 'رسم التامين الصحى (قطعية)' },
  { code: 'OF01', type: 'T12', en: 'Other fees (rate)', ar: 'رسوم أخرى (نسبة)' },
  { code: 'OF02', type: 'T12', en: 'Other fees (amount)', ar: 'رسوم أخرى (قطعية)' },
  { code: 'ST03', type: 'T13', en: 'Stamping tax (percentage)', ar: 'ضريبه الدمغه (نسبيه)' },
  { code: 'ST04', type: 'T14', en: 'Stamping tax (amount)', ar: 'ضريبه الدمغه (قطعيه)' },
  { code: 'Ent03', type: 'T15', en: 'Entertainment tax (rate)', ar: 'ضريبة الملاهى (نسبة)' },
  { code: 'Ent04', type: 'T15', en: 'Entertainment tax (amount)', ar: 'ضريبة الملاهى (قطعية)' },
  { code: 'RD03', type: 'T16', en: 'Resource development fee (rate)', ar: 'رسم تنميه الموارد (نسبة)' },
  { code: 'RD04', type: 'T16', en: 'Resource development fee (amount)', ar: 'رسم تنميه الموارد (قطعية)' },
  { code: 'SC03', type: 'T17', en: 'Service charges (rate)', ar: 'رسم خدمة (نسبة)' },
  { code: 'SC04', type: 'T17', en: 'Service charges (amount)', ar: 'رسم خدمة (قطعية)' },
  { code: 'Mn03', type: 'T18', en: 'Municipality fees (rate)', ar: 'رسم المحليات (نسبة)' },
  { code: 'Mn04', type: 'T18', en: 'Municipality fees (amount)', ar: 'رسم المحليات (قطعية)' },
  { code: 'MI03', type: 'T19', en: 'Medical insurance fee (rate)', ar: 'رسم التامين الصحى (نسبة)' },
  { code: 'MI04', type: 'T19', en: 'Medical insurance fee (amount)', ar: 'رسم التامين الصحى (قطعية)' },
  { code: 'OF03', type: 'T20', en: 'Other fees (rate)', ar: 'رسوم أخرى (نسبة)' },
  { code: 'OF04', type: 'T20', en: 'Other fees (amount)', ar: 'رسوم أخرى (قطعية)' },
];

/** The subtypes the authority lists for one tax type. Empty for a type the SDK gives no subtypes for. */
export function subtypesFor(taxType: string): readonly TaxSubtype[] {
  return TAX_SUBTYPES.filter((subtype) => subtype.type === taxType);
}

/** Whether the authority lists this subtype at all, whatever its type. */
export function isKnownSubtype(code: string): boolean {
  return TAX_SUBTYPES.some((subtype) => subtype.code === code);
}
