import { api } from "./api/client";
import type { PayloadDto } from "./payload";
export interface CycleVersion { version: number; state: "draft" | "published"; canvas: PayloadDto; created_at: string; published_at: string | null }
export const saveCycleDraft = (id: string, canvas: PayloadDto) => api(`/admin/cycles/${id}/draft`, { method: "PUT", body: canvas });
export const cycleHistory = (id: string) => api<{ items: CycleVersion[] }>(`/admin/cycles/${id}/versions`);
export const publishCycleDraft = (id: string) => api(`/admin/cycles/${id}/publish`, { method: "POST", body: {} });
export const rollbackCycle = (id: string, version: number) => api(`/admin/cycles/${id}/rollback/${version}`, { method: "POST", body: {} });
