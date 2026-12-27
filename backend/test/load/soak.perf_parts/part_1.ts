import { h, tokens, seededDocIds, createDraft, submit, record, samples, sleep, SAMPLE_SECONDS } from './part_0.js';

export async function uploadAttachment(docId: string): Promise<{ status: number; id?: string }> {
  const boundary = '----flowsoakboundary';
  const content = 'soak receipt';
  const body = [`--${boundary}`, 'Content-Disposition: form-data; name="file"; filename="receipt.txt"', 'Content-Type: text/plain', '', content, `--${boundary}--`, ''].join('\r\n');
  const res = await h.value.app.inject({
    method: 'POST',
    url: `/api/v1/documents/${docId}/attachments`,
    headers: { authorization: `Bearer ${tokens.employee}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
    payload: body,
  });
  return { status: res.statusCode, id: res.body ? (JSON.parse(res.body) as { id: string }).id : undefined };
}

export async function step(kind: string, i: number): Promise<[string, number, boolean]> {
  switch (kind) {
    case 'docsMine': {
      const r = await h.value.call('GET', '/documents', { token: tokens.employee });
      return ['GET /documents (employee, mine)', 0, r.status === 200];
    }
    case 'docsVisible': {
      const r = await h.value.call('GET', '/documents?scope=visible', { token: tokens.cfo });
      return ['GET /documents scope=visible (cfo)', 0, r.status === 200];
    }
    case 'inbox': {
      const r = await h.value.call('GET', '/inbox', { token: tokens.cfo });
      return ['GET /inbox (cfo)', 0, r.status === 200];
    }
    case 'dashboard': {
      const r = await h.value.call('GET', '/dashboards/summary', { token: tokens.cfo });
      return ['GET /dashboards/summary (cfo)', 0, r.status === 200];
    }
    case 'notifications': {
      const r = await h.value.call('GET', '/notifications', { token: tokens.employee });
      return ['GET /notifications (employee)', 0, r.status === 200];
    }
    case 'detail': {
      const id = seededDocIds.value[i % seededDocIds.value.length]!;
      const r = await h.value.call('GET', `/documents/${id}`, { token: tokens.employee });
      return ['GET /documents/:id (employee)', 0, r.status === 200];
    }
    case 'create': {
      const r = await h.value.call('POST', '/documents', {
        token: tokens.employee,
        body: { typeCode: 'CDV', siteId: h.value.sites.F1, summary: 'soak voucher', amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'soak' } },
      });
      return ['POST /documents (create)', 0.01, r.status === 201];
    }
    case 'approve': {
      // Full chain: draft -> submit -> first approval step, as three sequential calls.
      try {
        const d = await createDraft();
        await submit(d.id, d.version);
        const cur = await h.value.call('GET', `/documents/${d.id}`, { token: tokens.deptmanager });
        if (cur.status !== 200) return ['approve chain (create+submit+approve)', 0.01, false];
        const a = await h.value.call('POST', `/documents/${d.id}/approve`, { token: tokens.deptmanager, body: { version: cur.body.version } });
        return ['approve chain (create+submit+approve)', 0.01, a.status === 204];
      } catch {
        return ['approve chain (create+submit+approve)', 0.01, false];
      }
    }
    case 'attach': {
      // Submit a draft, upload a receipt, list and download it.
      try {
        const d = await createDraft();
        await submit(d.id, d.version);
        const up = await uploadAttachment(d.id);
        if (up.status !== 201 || up.id === undefined) return ['attachment flow (upload+list+download)', 0.01, false];
        const list = await h.value.call('GET', `/documents/${d.id}/attachments`, { token: tokens.employee });
        if (list.status !== 200) return ['attachment flow (upload+list+download)', 0.01, false];
        const dl = await h.value.app.inject({ method: 'GET', url: `/api/v1/attachments/${up.id}/download`, headers: { authorization: `Bearer ${tokens.employee}` } });
        return ['attachment flow (upload+list+download)', 0.01, dl.statusCode === 200];
      } catch {
        return ['attachment flow (upload+list+download)', 0.01, false];
      }
    }
    default:
      return ['unknown', 0, false];
  }
}

export const MIX = ['docsMine', 'docsVisible', 'inbox', 'dashboard', 'notifications', 'create', 'approve', 'attach', 'docsMine', 'docsVisible', 'inbox', 'detail'] as const;

export async function worker(deadline: number, workerIndex: number): Promise<void> {
  let i = 0;
  while (Date.now() < deadline) {
    const kind = MIX[(i + workerIndex * 3) % MIX.length]!;
    const t0 = performance.now();
    const [label, maxErrorRate, ok] = await step(kind, i);
    record(label, maxErrorRate, performance.now() - t0, ok);
    i++;
  }
}

export async function sampler(stop: () => boolean): Promise<void> {
  const t0 = Date.now();
  while (!stop()) {
    const m = process.memoryUsage();
    samples.push({
      tMin: (Date.now() - t0) / 60_000,
      heapMB: m.heapUsed / 1_048_576,
      rssMB: m.rss / 1_048_576,
      poolTotal: h.value.pool.totalCount,
      poolIdle: h.value.pool.idleCount,
      poolWaiting: h.value.pool.waitingCount,
    });
    await sleep(SAMPLE_SECONDS * 1000);
  }
}
