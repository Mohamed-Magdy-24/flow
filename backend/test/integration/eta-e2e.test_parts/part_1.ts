import { describe, expect, it } from 'vitest';
import { signedPaper, h, submissions, tokens, CLIENT_SECRET, BRIDGE_MARKER, bridge, mode, servers, etaPort } from './part_0.js';

describe('the ETA path, end to end', () => {
  it('1. a real paper is built, signed and accepted, and the answer is written down', async () => {
    const id = await signedPaper('ETA e2e: the successful send', h.value.sites.F1);
    const before = submissions().length;

    const submit = await h.value.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    expect(submit.status).toBe(200);
    expect(submit.body.outcome).toBe('accepted');
    expect(submit.body.httpStatus).toBe(202);
    expect(submit.body.etaUuid).toBe('ETA-UUID-1');
    expect(submit.body.longId).toBe('ETA-LONG-1');
    expect(submit.body.submissionUuid).toBe('SUB-ETA-1');
    expect(JSON.stringify(submit.body)).not.toContain(CLIENT_SECRET);

    // Exactly one call reached the authority, with the token it was given and the signed document.
    expect(submissions().length).toBe(before + 1);
    const sent = submissions().at(-1)!;
    expect(sent.authorization).toBe('Bearer eta-access-token');
    const body = JSON.parse(sent.body) as { documents: { internalID: string; signatures: { type: string; value: string }[] }[] };
    expect(body.documents[0]?.signatures[0]?.value).toBe(BRIDGE_MARKER);
    expect(sent.body).not.toContain(CLIENT_SECRET);

    const read = await h.value.call('GET', `/documents/${id}/eta`, { token: tokens.cfo! });
    expect(read.body.document.status).toBe('accepted');
    expect(read.body.document.etaUuid).toBe('ETA-UUID-1');
    // ETA has answered, but no verification link is configured for this factory, so the QR says so
    // instead of drawing a code that would lead nowhere.
    expect(read.body.document.qr.status).toBe('pending');
    expect(String(read.body.document.qr.reason)).toMatch(/verification URL template|UUID/i);

    const attempts = await h.value.call('GET', `/documents/${id}/eta/attempts`, { token: tokens.cfo! });
    expect(attempts.status).toBe(200);
    expect(attempts.body).toHaveLength(1);
    expect(attempts.body[0]).toMatchObject({ attempt: 1, outcome: 'accepted', httpStatus: 202, etaUuid: 'ETA-UUID-1', correlationId: 'corr-eta-1' });
  });

  it('2. a person without the right gets 403, and nothing reaches the authority', async () => {
    const id = await signedPaper('ETA e2e: a person without the right', h.value.sites.F1);
    const before = submissions().length;

    const submit = await h.value.call('POST', `/documents/${id}/eta/submit`, { token: tokens.accountant! });
    expect(submit.status).toBe(403);
    expect(JSON.stringify(submit.body)).toMatch(/documents\.etaSubmit|Only finance and administration/i);
    expect(submissions().length).toBe(before);

    // Signing is refused for the same person, before the bridge is asked anything.
    const bridgeBefore = bridge.value.seen.length;
    const sign = await h.value.call('POST', `/documents/${id}/eta/sign`, { token: tokens.accountant! });
    expect(sign.status).toBe(403);
    expect(bridge.value.seen.length).toBe(bridgeBefore);
  });

  it('3. a paper in a factory the person cannot see is 404, never 403', async () => {
    const id = await signedPaper('ETA e2e: a paper in another factory', h.value.sites.F1);
    const before = submissions().length;

    // employee2 belongs to the other factory only.
    const submit = await h.value.call('POST', `/documents/${id}/eta/submit`, { token: tokens.employee2! });
    expect(submit.status).toBe(404);
    expect(JSON.stringify(submit.body)).not.toMatch(/permission|documents\.etaSubmit/i);
    expect(submissions().length).toBe(before);

    const read = await h.value.call('GET', `/documents/${id}/eta`, { token: tokens.employee2! });
    expect(read.status).toBe(404);
    const attempts = await h.value.call('GET', `/documents/${id}/eta/attempts`, { token: tokens.employee2! });
    expect(attempts.status).toBe(404);
  });

  it('4a. the authority answers something that is not a submission: the failure is recorded, not accepted', async () => {
    const id = await signedPaper('ETA e2e: an unreadable answer', h.value.sites.F1);
    mode.value = 'garbage';
    const submit = await h.value.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    mode.value = 'accepted';

    expect(submit.status).toBe(409);
    expect(String(submit.body.error?.message ?? submit.body.message)).toMatch(/did not take the submission/i);
    expect(JSON.stringify(submit.body)).not.toContain(CLIENT_SECRET);

    const read = await h.value.call('GET', `/documents/${id}/eta`, { token: tokens.cfo! });
    // Nothing was submitted, so the document is still only signed and can be sent again.
    expect(read.body.document.status).toBe('signed');
    expect(read.body.document.etaUuid).toBeNull();

    const attempts = await h.value.call('GET', `/documents/${id}/eta/attempts`, { token: tokens.cfo! });
    expect(attempts.body).toHaveLength(1);
    expect(attempts.body[0].outcome).toBe('failed');
    expect(attempts.body[0].httpStatus).toBe(200);
    expect(attempts.body[0].errorCode).toBe('unreadable-response');
    expect(String(attempts.body[0].errorMessage)).toMatch(/no submission|could not be read/i);

    // The document can be sent again: a failed attempt is not a dead end.
    const again = await h.value.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    expect(again.status).toBe(200);
    expect(again.body.attempt).toBe(2);
    expect(again.body.outcome).toBe('accepted');
  });

  it('4b. the authority rejects the document: the code and the message are kept', async () => {
    const id = await signedPaper('ETA e2e: a rejection', h.value.sites.F1);
    mode.value = 'rejected';
    const submit = await h.value.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    mode.value = 'accepted';

    expect(submit.status).toBe(200);
    expect(submit.body.outcome).toBe('rejected');
    expect(submit.body.errorCode).toBe('InvalidTaxRate');
    expect(submit.body.errorMessage).toMatch(/tax subtype/i);

    const read = await h.value.call('GET', `/documents/${id}/eta`, { token: tokens.cfo! });
    expect(read.body.document.status).toBe('rejected');
  });

  it('4c. nothing listening at all: a transport failure is recorded, with no secret in it', async () => {
    const id = await signedPaper('ETA e2e: nothing listening', h.value.sites.F1);
    // Stop the stand-in, so the port the app was pointed at refuses connections.
    await new Promise<void>((resolve) => {
      const server = servers.find((s) => (s.address() as { port?: number } | null)?.port === etaPort.value);
      if (!server) return resolve();
      server.close(() => resolve());
    });

    const submit = await h.value.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    expect(submit.status).toBe(409);
    expect(String(submit.body.error?.message ?? submit.body.message)).toMatch(/could not be reached/i);
    expect(JSON.stringify(submit.body)).not.toContain(CLIENT_SECRET);

    const attempts = await h.value.call('GET', `/documents/${id}/eta/attempts`, { token: tokens.cfo! });
    expect(attempts.body).toHaveLength(1);
    expect(attempts.body[0]).toMatchObject({ outcome: 'failed', errorCode: 'transport' });
    expect(JSON.stringify(attempts.body)).not.toContain(CLIENT_SECRET);
  });
});
