// Single DTO boundary for untyped API payloads (mirrors mobile PayloadDto).
export interface PayloadDto {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}
export const asDto = (v: unknown): PayloadDto => (v && typeof v === 'object' ? (v as PayloadDto) : {});
export const asList = (v: unknown): PayloadDto[] => (Array.isArray(v) ? v.map(asDto) : []);
export const asStr = (v: unknown): string => (v == null ? '' : String(v));
export const asNum = (v: unknown): number => (typeof v === 'number' ? v : Number(v) || 0);
export const asBool = (v: unknown): boolean => v === true;
