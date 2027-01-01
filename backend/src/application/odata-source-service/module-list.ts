import type { Principal } from '../../domain/authorization.js';
import { ODataSourceService } from './odata-source-service.js';

export interface NavisionModuleList {
  /** True only when the server itself answered; never inferred. */
  readonly ok: boolean;
  readonly serviceUrl: string;
  readonly modules: readonly string[];
  /** What to tell the person when the server did not answer, in plain words. */
  readonly message: string | null;
}

/** The record sets the server publishes to this account, read from the service's own description. */
export function entitySetsFromMetadata(xml: string): string[] {
  const names: string[] = [];
  for (const match of xml.matchAll(/<EntitySet\b[^>]*\bName="([^"]+)"/g)) {
    if (match[1]) names.push(match[1]);
  }
  return [...new Set(names)].sort();
}

/**
 * What his Navision account can reach, asked of the server each time. Nothing is cached and nothing is
 * guessed: with no server answering, the answer says so and carries no list, because an empty list would
 * read as "your account holds no modules", which is a different and untrue thing.
 */
export const __ODataSourceService_moduleList: ODataSourceService['moduleList'] = async function(this: ODataSourceService, p: Principal, integrationId: string, sourceId: string): Promise<NavisionModuleList> {
    this.assertModuleRole(p);
    const loaded = await this.load(integrationId, sourceId);
    const serviceUrl = String(loaded.source.service_url).replace(/\/+$/, '');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    try {
      const res = await this.callSource(`${serviceUrl}/$metadata`, { headers: this.headersFor(loaded.source) }, controller.signal, loaded.source);
      if (res.status === 401 || res.status === 403) {
        return { ok: false, serviceUrl, modules: [], message: 'Navision refused the sign-in, so your modules cannot be read. Check the username and the password on this connection.' };
      }
      if (res.status < 200 || res.status >= 300) {
        return { ok: false, serviceUrl, modules: [], message: `Navision answered HTTP ${res.status}, so your modules cannot be read.` };
      }
      const modules = entitySetsFromMetadata(res.text);
      if (modules.length === 0) {
        return { ok: false, serviceUrl, modules: [], message: 'Navision answered, but not with a service description, so your modules cannot be read. Check that the address points at the OData service.' };
      }
      return { ok: true, serviceUrl, modules, message: null };
    } catch {
      // The sentence a person reads stays in his language: the raw network error belongs in a log, not on a
      // page, and the address is already on the screen.
      return { ok: false, serviceUrl, modules: [], message: 'Navision could not be reached, so your modules cannot be read yet. Check the address and that the server is running.' };
    } finally {
      clearTimeout(timer);
    }
  };
