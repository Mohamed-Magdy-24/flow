import type { FormField, FormSchema } from './form-schema.js';

/**
 * A document type's fields come in two roles.
 *
 * An approver field is part of the form a person fills and an approver decides on. Its value is the
 * payload of the paper, and it is fixed at the moment of a decision.
 *
 * A reference field is written by a system outside Flow: the code a system of record gives a paper once
 * finance has entered it there, for instance. It is declared on the type as externally writable, it is
 * never part of the payload, and its value lives beside the paper with the connection that wrote it and
 * the moment it was written. So a reference value can arrive after an approval without changing one
 * thing the approver saw.
 */
export function isReferenceField(field: { reference?: boolean }): boolean {
  return field.reference === true;
}

/** The fields of a type an external system may write, in the order the type lists them. */
export function referenceFields(schema: FormSchema): FormField[] {
  return (schema.fields ?? []).filter((f) => isReferenceField(f));
}

/** The field an external system writes, or null when the type has no such reference field. */
export function findReferenceField(schema: FormSchema, key: string): FormField | null {
  return referenceFields(schema).find((f) => f.key === key) ?? null;
}
