import { z } from 'zod';

export const fieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-zA-Z0-9]*$/),
  type: z.enum(['text', 'longtext', 'number', 'date', 'select']),
  required: z.boolean(),
  /**
   * The translation key of a seeded field. A field the GM/CFO adds on the type canvas has no
   * translation key of its own, so its labels live in labelEn/labelAr and the key is derived from
   * the field key. One canonical key per field is what makes a configuration file round-trip.
   */
  labelKey: z.string().min(1).optional(),
  /** Labels for fields added by an admin (no translation key exists for them). */
  labelEn: z.string().min(1).max(80).optional(),
  labelAr: z.string().min(1).max(80).optional(),
  options: z.array(z.string()).optional(),
  maxLength: z.number().int().positive().optional(),
  /**
   * A reference field: written by a system outside Flow, never by the person filling the form and never part
   * of the payload an approver decided on. Its value is held beside the paper (see reference-fields.ts), so a
   * code that arrives after the last approval changes nothing anyone saw.
   */
  reference: z.boolean().optional(),
}).transform((f) => ({ ...f, labelKey: f.labelKey ?? `custom.${f.key}` }));

export const formSchemaDef = z.object({ amountRequired: z.boolean(), fields: z.array(fieldSchema) });

export type FormField = z.infer<typeof fieldSchema>;

/** The canonical label key of a field, including one stored before the key was derived. */
export function labelKeyOf(f: { key: string; labelKey?: string | undefined }): string {
  return f.labelKey ?? `custom.${f.key}`;
}
export type FormSchema = z.infer<typeof formSchemaDef>;

function validatorFor(field: FormField): z.ZodTypeAny {
  switch (field.type) {
    case 'number':
      return z.number().finite();
    case 'date':
      return z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
    case 'select': {
      const options = field.options ?? [];
      if (options.length === 0) return z.string().max(field.maxLength ?? 200);
      return z.enum(options as [string, ...string[]]);
    }
    default:
      return z.string().max(field.maxLength ?? 2000);
  }
}

/** Builds a strict payload validator from a stored form schema (the form engine, spec 13.1). */
export function buildPayloadValidator(schema: FormSchema): z.ZodTypeAny {
  const shape: { [field: string]: z.ZodTypeAny } = {};
  for (const field of schema.fields) {
    // A reference field is written by an external system, not by the person: it is never part of the payload.
    if (field.reference === true) continue;
    const v = validatorFor(field);
    shape[field.key] = field.required ? v : v.optional();
  }
  return z.object(shape).strict();
}

/**
 * The words a configured option is printed with. A type stores the option's value ("cash"), which is an
 * internal token: printing it puts lower-case Latin on a supplier's document in any language. The names
 * live here, in the domain that owns the values, so the sheet and the voucher read one list; the web
 * dictionary repeats them for the screen and a test holds the two together.
 */
export const OPTION_NAMES: { readonly [code: string]: { en: string; ar: string } } = {
  cash: { en: 'Cash', ar: 'نقدًا' },
  cheque: { en: 'Cheque', ar: 'شيك' },
  transfer: { en: 'Bank transfer', ar: 'تحويل بنكي' },
};

/** The words for a stored option value, or null when nobody has named it. Never the raw value. */
export function optionName(value: string, lang: 'en' | 'ar'): string | null {
  return OPTION_NAMES[value]?.[lang] ?? null;
}
