

export type ImportReport = { created: number; duplicates: number; failed: number; rows: { file: string; status: string; error?: string }[] };
