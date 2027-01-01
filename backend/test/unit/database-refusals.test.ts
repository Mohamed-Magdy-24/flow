import { describe, expect, it } from 'vitest';
import { describeDatabaseError } from '../../src/interfaces/http/error-handler.js';

/**
 * A refusal the database raises is still a refusal a person has to act on. These are the four ways
 * Postgres can refuse an insert, and each answer has to name the field and the cause - never
 * "Already exists" or "Reference or value is not valid".
 */
describe('a refusal the database raises says which field and why', () => {
  it('names the field a unique violation refused', () => {
    const said = describeDatabaseError({ code: '23505', constraint: 'sites_code_key', detail: 'Key (code)=(BNF) already exists.' });
    expect(said).toEqual({ status: 409, code: 'conflict', message: 'That code is already used by another record.', fields: { code: 'duplicate' } });
  });

  it('names the field a missing reference refused', () => {
    const said = describeDatabaseError({ code: '23503', constraint: 'departments_site_id_fkey', detail: 'Key (site_id)=(...) is not present in table "sites".' });
    expect(said?.status).toBe(422);
    expect(said?.message).toBe('That site id does not exist, so this cannot be saved.');
    expect(said?.fields).toEqual({ site_id: 'unknown_reference' });
  });

  it('names the field a check constraint refused', () => {
    const said = describeDatabaseError({ code: '23514', constraint: 'documents_amount_check' });
    expect(said?.status).toBe(422);
    expect(said?.message).toContain('amount');
  });

  it('says a value could not be read, not that it is invalid', () => {
    const said = describeDatabaseError({ code: '22001', detail: 'value too long for type character varying(8)' });
    expect(said?.status).toBe(422);
    expect(said?.message).toContain('cannot be read as the value this field needs');
  });

  it('leaves an error it does not recognise to the general handler', () => {
    expect(describeDatabaseError({ code: 'XX000' })).toBeNull();
    expect(describeDatabaseError({})).toBeNull();
  });
});
