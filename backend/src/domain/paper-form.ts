import { z } from 'zod';

/**
 * What a paper type declares about its own form beyond the fields: the named
 * attachment slots it must carry, and where each signature is printed.
 *
 * A slot is a named place for a file ("supplier invoice"). A required slot is
 * satisfied only by a file uploaded into that slot, so two unrelated files can
 * no longer pass a type that needs the invoice and the delivery note. The plain
 * min-attachments count stays for types that only care how many files arrive.
 */
export interface AttachmentSlot {
  readonly key: string;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly required: boolean;
}

export const attachmentSlotSchema = z
  .object({
    key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
    nameEn: z.string().trim().min(1).max(80),
    nameAr: z.string().trim().min(1).max(80),
    required: z.boolean().default(false),
  })
  .strict();

export const attachmentSlotsSchema = z
  .array(attachmentSlotSchema)
  .max(20)
  .refine((slots) => new Set(slots.map((s) => s.key)).size === slots.length, 'duplicate');

/** Reads the stored slots defensively: a row written before slots existed reads as none. */
export function readAttachmentSlots(value: unknown): AttachmentSlot[] {
  const parsed = attachmentSlotsSchema.safeParse(value ?? []);
  return parsed.success ? parsed.data : [];
}

/** The required slots a paper still misses, given the slot keys its files carry. */
export function missingRequiredSlots(slots: readonly AttachmentSlot[], presentKeys: readonly (string | null)[]): AttachmentSlot[] {
  const present = new Set(presentKeys.filter((k): k is string => k !== null));
  return slots.filter((s) => s.required && !present.has(s.key));
}

/**
 * Where a signature is printed on this type's form. The subject is a role or one
 * named person; a person placement beats a role placement for that signer. The
 * anchor is the header, the footer, the approvals table, or the key of a form
 * field the signature sits beside.
 */
export interface SignaturePlacement {
  readonly subjectKind: 'role' | 'person';
  readonly roleCode: string | null;
  readonly userId: string | null;
  readonly anchor: string;
}

export const SIGNATURE_ANCHORS = ['header', 'footer', 'approvals'] as const;

export const signaturePlacementSchema = z
  .object({
    subjectKind: z.enum(['role', 'person']),
    roleCode: z.string().regex(/^[a-z][a-z0-9_]{1,59}$/).nullable().default(null),
    userId: z.string().uuid().nullable().default(null),
    anchor: z.string().trim().min(1).max(40),
  })
  .strict()
  .refine((p) => (p.subjectKind === 'role' ? p.roleCode !== null && p.userId === null : p.userId !== null && p.roleCode === null), 'subject');

export const signaturePlacementsSchema = z.array(signaturePlacementSchema).max(30);

export function readSignaturePlacements(value: unknown): SignaturePlacement[] {
  const parsed = signaturePlacementsSchema.safeParse(value ?? []);
  return parsed.success ? parsed.data : [];
}

/** A placement anchor must name the header, the footer, the approvals table, or a field of the form. */
export function invalidPlacementAnchor(
  placements: readonly SignaturePlacement[],
  fields: readonly { key: string }[],
): string | undefined {
  const allowed = new Set<string>([...SIGNATURE_ANCHORS, ...fields.map((f) => f.key)]);
  return placements.map((p) => p.anchor).find((anchor) => !allowed.has(anchor));
}

/**
 * The anchor one signer's signature prints at: their own placement first, then
 * their role's, then the approvals table every form has always used.
 */
export function placementAnchorFor(
  placements: readonly SignaturePlacement[],
  signer: { userId: string | null; roleCode: string | null },
): string {
  const own = signer.userId ? placements.find((p) => p.subjectKind === 'person' && p.userId === signer.userId) : undefined;
  if (own) return own.anchor;
  const byRole = signer.roleCode ? placements.find((p) => p.subjectKind === 'role' && p.roleCode === signer.roleCode) : undefined;
  return byRole?.anchor ?? 'approvals';
}
