import { assertFieldsEditable } from '../../domain/rules/fields.js';
import { invalid, notFound } from '../../shared/errors.js';
import { hasSiteAccess } from '../../domain/authorization.js';
import { mappingMatchesConnection } from '../../domain/factory-binding.js';
import { can } from '../../domain/capabilities.js';
import { canOpenDocument } from '../document-visibility.js';
import { IntegrationDispatchService } from './part_0.js';

const __proto_IntegrationDispatchService_applyMapping: IntegrationDispatchService['applyMapping'] = async function(this: IntegrationDispatchService, map: Record<string, unknown>, body: Record<string, unknown>, tokenId: string, integrationId: string, callId: string | null = null) {
    // Defence for rows written before the binding existed: a bound connection's mapping
    // never raises or touches a paper of another factory.
    const boundRow = await this.pool.query('SELECT site_id, owner_user_id FROM integrations WHERE id = $1', [integrationId]);
    const boundSiteId = (boundRow.rows[0]?.site_id as string | null) ?? null;
    if (!mappingMatchesConnection(boundSiteId, (map.site_id as string | null) ?? null)) {
      throw invalid('This connection is bound to one factory; its mapping names another', { siteId: 'factory_mismatch' });
    }
    // On a bound connection a create mapping must name that factory exactly
    // (a null factory is not a wildcard), and papers are raised for the
    // link's owner, never for somebody else under the owner's credentials.
    if (boundSiteId && map.target_kind === 'create_document'
        && (map.site_id !== boundSiteId || map.created_by_user_id !== boundRow.rows[0]?.owner_user_id)) {
      throw invalid('A personal link raises papers only in its factory, for its owner', { siteId: 'factory_mismatch' });
    }
    const fieldMap = (map.field_map as Record<string, string>) ?? {};
    const mapped: Record<string, unknown> = {};
    for (const [from, to] of Object.entries(fieldMap)) {
      // A target written as payload.<field> fills one field of the paper's form, so an external record maps onto
      // the fields the document type defines instead of only onto the summary.
      if (to.startsWith('payload.') || to.startsWith('fields.')) {
        const prefix = to.startsWith('payload.') ? 'payload.' : 'fields.';
        const form = (mapped.payload as Record<string, unknown> | undefined) ?? {};
        form[to.slice(prefix.length)] = body[from];
        mapped.payload = form;
        mapped.fields = { ...((mapped.fields as Record<string, unknown> | undefined) ?? {}), [to.slice(prefix.length)]: body[from] };
        continue;
      }
      mapped[to] = body[from];
    }
    if (map.target_kind === 'create_document') {
      const type = await this.pool.query('SELECT id, workflow_id FROM document_types t WHERE t.code = $1', [map.type_code as string]);
      if (type.rowCount === 0) throw invalid('The mapped document type does not exist', { typeCode: 'unknown' });
      // The account the mapping raises papers for must be able to see that factory: an outside system
      // does not get to put a paper somewhere its owner could never open it.
      const acting = await this.users.loadPrincipal(this.pool, map.created_by_user_id as string);
      if (!acting) throw invalid('The account this mapping raises papers for cannot act', { createdByUserId: 'inactive' });
      if (!hasSiteAccess(acting, map.site_id as string)) {
        throw invalid('The account this mapping raises papers for cannot see that factory', { siteId: 'not_visible' });
      }
      // A personal link is self-service configuration, so it cannot raise a
      // paper type its owner was never granted on the access screen.
      if (boundSiteId && !can(acting, 'admin.integrations')) {
        const grant = await this.pool.query(
          'SELECT 1 FROM user_type_grants WHERE user_id = $1 AND doc_type_id = $2',
          [map.created_by_user_id, type.rows[0].id],
        );
        if (!grant.rows.length) throw invalid('The account this mapping raises papers for is not granted that document type', { typeCode: 'not_granted' });
      }
      const owner = await this.pool.query('SELECT department_id FROM users WHERE id = $1', [map.created_by_user_id as string]);
      const r = await this.pool.query(
        `INSERT INTO documents (doc_type_id, workflow_id, site_id, department_id, creator_id, summary, amount, currency, payload, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'DRAFT') RETURNING id`,
        [
          type.rows[0].id as string,
          type.rows[0].workflow_id as string,
          map.site_id as string,
          (owner.rows[0]?.department_id as string | null) ?? null,
          map.created_by_user_id as string,
          String(mapped.summary ?? body.summary ?? 'Inbound integration'),
          mapped.amount === undefined ? null : String(mapped.amount),
          mapped.currency === undefined ? this.installationCurrency : String(mapped.currency),
          JSON.stringify(mapped.payload ?? {}),
        ],
      );
      return r.rows[0].id as string;
    }
    if (map.target_kind === 'change_status') {
      // The old behaviour, refused: an outside system could set APPROVED or PAID on a paper nobody
      // approved. Status moves only through submit, approve, return, withdraw, pay, purchase and cancel.
      throw invalid('An inbound integration cannot change the status of a paper', { targetKind: 'not_allowed' });
    }
    if (map.target_kind !== 'update_fields') throw invalid('Unknown inbound target', { targetKind: 'unknown' });
    const id = String(mapped.documentId ?? body.documentId ?? '');
    if (!id) throw invalid('A field update needs the paper it applies to', { documentId: 'required' });
    if (!map.created_by_user_id) throw invalid('A field update needs the account it acts as', { createdByUserId: 'required' });
    // The paper must be one the account behind the mapping could open. An outside system does not get to
    // reach a paper that person could not read themselves, in their own factory or any other.
    const acting = await this.users.loadPrincipal(this.pool, map.created_by_user_id as string);
    const paper = await this.docs.get(this.pool, id);
    if (!acting || !paper || !(await canOpenDocument(this.pool, this.docs, acting, paper))) throw notFound('Document not found');
    if (boundSiteId && paper.siteId !== boundSiteId) throw notFound('Document not found');
    const type = await this.docs.findTypeById(this.pool, paper.docTypeId);
    const isDraft = paper.status === 'DRAFT';
    const schema = (type?.formSchema ?? {}) as { fields?: { key?: string; reference?: boolean }[] };
    const row = { payload: paper.payload };
    const referenceFields = new Set((schema.fields ?? []).filter((f) => f.reference === true && typeof f.key === 'string').map((f) => f.key as string));
    const fields = (mapped.fields ?? mapped.payload ?? {}) as Record<string, unknown>;
    const refused = Object.keys(fields).filter((k) => !isDraft && !referenceFields.has(k));
    if (refused.length > 0) {
      throw invalid('An integration may only write reference fields on a paper that has left draft', { fields: 'not_reference', refused: refused.join(',') });
    }
    // The integration writes as an account, so the field rules read the same as they would if that
    // person typed the values in: a field the account may not set is refused here, and named.
    const actorId = (map.created_by_user_id as string | undefined) ?? null;
    const actor = actorId ? await this.users.loadPrincipal(this.pool, actorId) : null;
    if (actor) {
      assertFieldsEditable(
        actor,
        {
          siteId: paper.siteId as string,
          departmentId: (paper.departmentId as string | null) ?? null,
          documentTypeId: paper.docTypeId as string,
          paperId: id,
          paper: {
            id,
            siteId: paper.siteId as string,
            departmentId: (paper.departmentId as string | null) ?? null,
            documentTypeId: paper.docTypeId as string,
            status: paper.status as string,
            creatorId: paper.creatorId as string,
            amount: paper.amount === null || paper.amount === undefined ? null : Number(paper.amount),
            stepNo: (paper.currentStep as number | null) ?? null,
          },
        },
        Object.keys(fields),
      );
    }
    // A reference field is held beside the paper, never inside it: the code a system writes onto a paper
    // that has already been decided must not change the payload an approver read.
    const written = Object.keys(fields).filter((k) => referenceFields.has(k));
    if (written.length > 0) {
      if (!this.references) throw invalid('This installation has no reference writer, so a code cannot be written', { referenceField: 'no_writer' });
      for (const key of written) {
        await this.references.write({
          documentId: id,
          fieldKey: key,
          value: String(fields[key] ?? ''),
          integrationId,
          callId,
        });
      }
    }
    const payloadFields = Object.fromEntries(Object.entries(fields).filter(([k]) => !referenceFields.has(k)));
    if (Object.keys(payloadFields).length === 0) return id;
    const before = (row.payload ?? {}) as Record<string, unknown>;
    const next = { ...before, ...payloadFields };
    await this.pool.query('UPDATE documents SET payload = $2, updated_at = now() WHERE id = $1', [id, JSON.stringify(next)]);
    for (const key of Object.keys(payloadFields)) {
      // The audit row names the account the integration acts as, the token, and what changed.
      await this.audit.append(this.pool, {
        actorId: (map.created_by_user_id as string | undefined) ?? null,
        entity: 'document',
        entityId: id,
        action: 'reference_updated',
        before: { field: key, value: before[key] ?? null },
        after: { field: key, value: fields[key] ?? null, tokenId, integrationId },
      });
    }
    return id;
  };
try { IntegrationDispatchService.prototype.applyMapping = __proto_IntegrationDispatchService_applyMapping; } catch { queueMicrotask(() => { IntegrationDispatchService.prototype.applyMapping = __proto_IntegrationDispatchService_applyMapping; }); }
