import { describe, expect, it } from 'vitest';
import { requestLogView } from '../../src/interfaces/http/request-log.js';

describe('request log view', () => {
  it('drops the query string so tickets never reach the logs', () => {
    const view = requestLogView({ method: 'GET', url: '/api/v1/realtime/socket?ticket=abc123', id: 'req-1' });
    expect(view).toEqual({ method: 'GET', url: '/api/v1/realtime/socket', id: 'req-1' });
    expect(JSON.stringify(view)).not.toContain('abc123');
  });

  it('keeps a plain path unchanged', () => {
    expect(requestLogView({ method: 'POST', url: '/api/v1/documents' }).url).toBe('/api/v1/documents');
  });
});
