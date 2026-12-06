/**
 * One upload policy for attachments, archive files and archive imports. A file is refused when its name
 * extension or its declared type is on the blocked list, or when its first bytes are those of a program
 * (Windows, Linux or macOS executables), whatever the name says.
 */
export type UploadPolicy = {
  blockedMimeTypes: ReadonlySet<string>;
  blockedExtensions: ReadonlySet<string>;
};

export function uploadPolicy(blockedMimeTypes: string[], blockedExtensions: string[]): UploadPolicy {
  return {
    blockedMimeTypes: new Set(blockedMimeTypes.map((t) => t.trim().toLowerCase()).filter(Boolean)),
    blockedExtensions: new Set(blockedExtensions.map((e) => e.trim().replace(/^\./, '').toLowerCase()).filter(Boolean)),
  };
}

export function extensionOf(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? '';
  return base.includes('.') ? base.split('.').pop()!.toLowerCase() : '';
}

const PROGRAM_SIGNATURES: readonly number[][] = [
  [0x4d, 0x5a], // MZ: Windows executables and DLLs
  [0x7f, 0x45, 0x4c, 0x46], // ELF: Linux executables
  [0xcf, 0xfa, 0xed, 0xfe], // Mach-O 64-bit (little endian)
  [0xce, 0xfa, 0xed, 0xfe], // Mach-O 32-bit (little endian)
  [0xca, 0xfe, 0xba, 0xbe], // Mach-O universal binary
];

/** True when the first bytes of the file are a program signature. */
export function startsLikeProgram(head: Uint8Array): boolean {
  return PROGRAM_SIGNATURES.some((sig) => sig.length <= head.length && sig.every((b, i) => head[i] === b));
}

/** True when the upload must be refused. `head` is the first bytes of the content, when they are known. */
export function uploadRefused(policy: UploadPolicy, file: { fileName: string; mimeType: string; head?: Uint8Array }): boolean {
  if (policy.blockedMimeTypes.has(file.mimeType.toLowerCase())) return true;
  if (policy.blockedExtensions.has(extensionOf(file.fileName))) return true;
  return file.head !== undefined && startsLikeProgram(file.head);
}
