import { useCallback, useEffect, useRef } from 'react';

/**
 * Autosaved form drafts, non-sensitive fields only.
 *
 * A draft survives a closed tab, a flat battery and a lost connection, so
 * it is kept in localStorage -- which is exactly why it must never hold
 * anything sensitive: anyone with the unlocked device (or any script that
 * ever runs on this origin) can read it back. Two gates enforce that:
 *
 * 1. Allowlist: the caller names the fields that may be saved. Anything
 *    not named is dropped, so a new sensitive field added to a form later
 *    is excluded by default, not by someone remembering to exclude it.
 * 2. Denylist: even an allowlisted field whose name smells sensitive
 *    (password, token, amount, salary, iban, ...) is dropped. The caller
 *    cannot opt a secret in by mistake.
 *
 * Drafts are scoped to the account, expire after a week, and are cleared
 * by the caller the moment the real save succeeds.
 */

export type DraftValues = {[key: string]: string};

const PREFIX = 'flow.draft.';
export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_DRAFT_BYTES = 16_384;

const SENSITIVE_KEY =
  /pass(word)?|token|secret|otp|totp|pin\b|iban|account|salary|wage|amount|price|cost|balance|national|passport|tax|rin\b|phone|email|signature|credential|auth/i;

export function isSensitiveDraftKey(key: string): boolean {
  return SENSITIVE_KEY.test(key);
}

/** Keep only allowlisted, non-sensitive, non-empty string fields. */
export function sanitizeDraft(values: DraftValues, allowedKeys: readonly string[]): DraftValues {
  const allowed = new Set(allowedKeys);
  const out: DraftValues = {};
  for (const [key, value] of Object.entries(values)) {
    if (!allowed.has(key) || isSensitiveDraftKey(key)) continue;
    if (typeof value !== 'string' || value === '') continue;
    out[key] = value;
  }
  return out;
}

const storageKey = (userId: string, formId: string) => `${PREFIX}${userId}.${formId}`;

interface StoredDraft {
  v: 1;
  savedAt: number;
  values: DraftValues;
}

export function saveDraft(userId: string, formId: string, values: DraftValues, allowedKeys: readonly string[]): void {
  if (!userId) return;
  const clean = sanitizeDraft(values, allowedKeys);
  try {
    if (Object.keys(clean).length === 0) {
      localStorage.removeItem(storageKey(userId, formId));
      return;
    }
    const stored: StoredDraft = { v: 1, savedAt: Date.now(), values: clean };
    const raw = JSON.stringify(stored);
    if (raw.length > MAX_DRAFT_BYTES) return;
    localStorage.setItem(storageKey(userId, formId), raw);
  } catch {
    // Private mode or a full quota: the form still works, it just does not autosave.
  }
}

export function loadDraft(userId: string, formId: string, allowedKeys: readonly string[]): DraftValues | null {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(storageKey(userId, formId));
    if (!raw) return null;
    const stored = JSON.parse(raw) as Partial<StoredDraft>;
    if (stored.v !== 1 || typeof stored.savedAt !== 'number' || !stored.values || typeof stored.values !== 'object') {
      localStorage.removeItem(storageKey(userId, formId));
      return null;
    }
    if (Date.now() - stored.savedAt > DRAFT_TTL_MS) {
      localStorage.removeItem(storageKey(userId, formId));
      return null;
    }
    // Re-sanitize on the way out too: a draft written by an older build
    // (or tampered with) never re-enters the form unchecked.
    const clean = sanitizeDraft(stored.values as DraftValues, allowedKeys);
    return Object.keys(clean).length > 0 ? clean : null;
  } catch {
    return null;
  }
}

export function clearDraft(userId: string, formId: string): void {
  if (!userId) return;
  try {
    localStorage.removeItem(storageKey(userId, formId));
  } catch {
    // Nothing to clear if storage itself is unavailable.
  }
}

/**
 * Debounced autosave for one form. `values` is re-sanitized on every save,
 * so the component may pass its whole state and only the allowlisted,
 * non-sensitive fields ever reach storage. Returns `clear` for the moment
 * the real save succeeds.
 */
export function useAutosaveDraft(options: {
  userId: string;
  formId: string;
  values: DraftValues;
  allowedKeys: readonly string[];
  enabled?: boolean;
  delayMs?: number;
}): { clear: () => void } {
  const { userId, formId, values, allowedKeys, enabled = true, delayMs = 500 } = options;
  const serialized = JSON.stringify(sanitizeDraft(values, allowedKeys));
  const allowedRef = useRef(allowedKeys);
  allowedRef.current = allowedKeys;

  useEffect(() => {
    if (!enabled || !userId) return;
    const timer = setTimeout(() => {
      saveDraft(userId, formId, JSON.parse(serialized) as DraftValues, allowedRef.current);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [enabled, userId, formId, serialized, delayMs]);

  const clear = useCallback(() => clearDraft(userId, formId), [userId, formId]);
  return { clear };
}
