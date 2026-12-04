// Creates and submits one demo Cash Disbursement Voucher as the demo employee, for the emulator screenshot run.
const base = process.env.API_BASE ?? 'http://localhost:4000/api/v1';
const password = process.env.DEMO_PASSWORD;
const domain = process.env.SEED_EMAIL_DOMAIN;
const call = async (method, path, token, body) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status} ${text}`);
  return text ? JSON.parse(text) : null;
};
const { accessToken } = await call('POST', '/auth/login', null, { email: `employee@${domain}`, password });
const sites = await call('GET', '/sites', accessToken);
const site = (sites.items ?? sites).find((s) => s.code === 'F1');
const doc = await call('POST', '/documents', accessToken, { typeCode: 'CDV', siteId: site.id, summary: 'Workshop materials - December', amount: '12500.00', currency: 'EGP', payload: { payee: 'Nile Supplies', paymentMethod: 'cash', purpose: 'Production materials' } });
await call('POST', `/documents/${doc.id}/submit`, accessToken, { version: doc.version });
console.log('created', doc.id);
