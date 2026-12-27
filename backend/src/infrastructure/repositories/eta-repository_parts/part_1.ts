import type { Db } from '../../db/pool.js';
import { EtaRepository } from './part_0.js';
import type { EtaProfileRow, EtaPartyRow, EtaLineRow } from './part_2.js';
import { iso } from './part_3.js';

const __proto_EtaRepository_saveProfile: EtaRepository['saveProfile'] = async function(this: EtaRepository, tx: Db, siteId: string, input: Omit<EtaProfileRow, 'siteId' | 'updatedAt'>, updatedBy: string) {
    await tx.query(
      `INSERT INTO eta_issuer_profiles (
         site_id, taxpayer_rin, taxpayer_name, taxpayer_activity_code, branch_id, serial_prefix, country, governate, region_city,
         street, building_number, postal_code, floor, room, landmark, additional_information, client_id,
         client_secret_sealed, environment, verification_url_template, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
       ON CONFLICT (site_id) DO UPDATE SET
         taxpayer_rin = EXCLUDED.taxpayer_rin,
         taxpayer_name = EXCLUDED.taxpayer_name,
         taxpayer_activity_code = EXCLUDED.taxpayer_activity_code,
         branch_id = EXCLUDED.branch_id,
         serial_prefix = EXCLUDED.serial_prefix,
         country = EXCLUDED.country,
         governate = EXCLUDED.governate,
         region_city = EXCLUDED.region_city,
         street = EXCLUDED.street,
         building_number = EXCLUDED.building_number,
         postal_code = EXCLUDED.postal_code,
         floor = EXCLUDED.floor,
         room = EXCLUDED.room,
         landmark = EXCLUDED.landmark,
         additional_information = EXCLUDED.additional_information,
         client_id = EXCLUDED.client_id,
         client_secret_sealed = EXCLUDED.client_secret_sealed,
         environment = EXCLUDED.environment,
         verification_url_template = EXCLUDED.verification_url_template,
         updated_by = EXCLUDED.updated_by,
         updated_at = now()`,
      [
        siteId,
        input.rin,
        input.name,
        input.activityCode,
        input.branchId,
        input.serialPrefix,
        input.country,
        input.governate,
        input.regionCity,
        input.street,
        input.buildingNumber,
        input.postalCode,
        input.floor,
        input.room,
        input.landmark,
        input.additionalInformation,
        input.clientId,
        input.clientSecretSealed,
        input.environment,
        input.verificationUrlTemplate,
        updatedBy,
      ],
    );
  };
try { EtaRepository.prototype.saveProfile = __proto_EtaRepository_saveProfile; } catch { queueMicrotask(() => { EtaRepository.prototype.saveProfile = __proto_EtaRepository_saveProfile; }); }

const __proto_EtaRepository_profile: EtaRepository['profile'] = async function(this: EtaRepository, db: Db, siteId: string) {
    const r = await db.query(
      `SELECT site_id, taxpayer_rin, taxpayer_name, taxpayer_activity_code, branch_id, serial_prefix, country, governate,
              region_city, street, building_number, postal_code, floor, room, landmark, additional_information,
              client_id, client_secret_sealed, environment, verification_url_template, updated_at
       FROM eta_issuer_profiles WHERE site_id = $1`,
      [siteId],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      siteId: row.site_id as string,
      rin: row.taxpayer_rin as string,
      name: row.taxpayer_name as string,
      activityCode: row.taxpayer_activity_code as string,
      branchId: row.branch_id as string,
      serialPrefix: (row.serial_prefix as string | null) ?? null,
      country: row.country as string,
      governate: row.governate as string,
      regionCity: row.region_city as string,
      street: row.street as string,
      buildingNumber: row.building_number as string,
      postalCode: (row.postal_code as string | null) ?? null,
      floor: (row.floor as string | null) ?? null,
      room: (row.room as string | null) ?? null,
      landmark: (row.landmark as string | null) ?? null,
      additionalInformation: (row.additional_information as string | null) ?? null,
      clientId: (row.client_id as string | null) ?? null,
      clientSecretSealed: (row.client_secret_sealed as string | null) ?? null,
      environment: row.environment as 'preproduction' | 'production',
      verificationUrlTemplate: (row.verification_url_template as string | null) ?? null,
      updatedAt: iso(row.updated_at as Date) as string,
    };
  };
try { EtaRepository.prototype.profile = __proto_EtaRepository_profile; } catch { queueMicrotask(() => { EtaRepository.prototype.profile = __proto_EtaRepository_profile; }); }

const __proto_EtaRepository_saveParty: EtaRepository['saveParty'] = async function(this: EtaRepository, tx: Db, documentId: string, input: EtaPartyRow, updatedBy: string) {
    await tx.query(
      `INSERT INTO document_invoice_parties (
         document_id, receiver_type, receiver_id, receiver_name, country, governate, region_city, street,
         building_number, postal_code, floor, room, landmark, additional_information, payment_terms, invoice_date, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       ON CONFLICT (document_id) DO UPDATE SET
         receiver_type = EXCLUDED.receiver_type, receiver_id = EXCLUDED.receiver_id,
         receiver_name = EXCLUDED.receiver_name, country = EXCLUDED.country, governate = EXCLUDED.governate,
         region_city = EXCLUDED.region_city, street = EXCLUDED.street, building_number = EXCLUDED.building_number,
         postal_code = EXCLUDED.postal_code, floor = EXCLUDED.floor, room = EXCLUDED.room, landmark = EXCLUDED.landmark,
         additional_information = EXCLUDED.additional_information, payment_terms = EXCLUDED.payment_terms,
         invoice_date = EXCLUDED.invoice_date, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [
        documentId,
        input.receiverType,
        input.receiverId,
        input.receiverName,
        input.country,
        input.governate,
        input.regionCity,
        input.street,
        input.buildingNumber,
        input.postalCode,
        input.floor,
        input.room,
        input.landmark,
        input.additionalInformation,
        input.paymentTerms,
        input.invoiceDate,
        updatedBy,
      ],
    );
  };
try { EtaRepository.prototype.saveParty = __proto_EtaRepository_saveParty; } catch { queueMicrotask(() => { EtaRepository.prototype.saveParty = __proto_EtaRepository_saveParty; }); }

const __proto_EtaRepository_replaceLines: EtaRepository['replaceLines'] = async function(this: EtaRepository, tx: Db, documentId: string, lines: readonly EtaLineRow[]) {
    await tx.query('DELETE FROM document_invoice_lines WHERE document_id = $1', [documentId]);
    for (const line of lines) {
      await tx.query(
        `INSERT INTO document_invoice_lines (
           document_id, line_no, description, item_type, item_code, unit_type, quantity, unit_price,
           discount_rate, discount_amount, tax_code, tax_subtype, tax_rate, fixed_tax_amount, internal_code)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [
          documentId,
          line.lineNo,
          line.description,
          line.itemType,
          line.itemCode,
          line.unitType,
          line.quantity,
          line.unitPrice,
          line.discountRate,
          line.discountAmount,
          line.taxCode,
          line.taxSubtype,
          line.taxRate,
          line.fixedTaxAmount,
          line.internalCode,
        ],
      );
    }
  };
try { EtaRepository.prototype.replaceLines = __proto_EtaRepository_replaceLines; } catch { queueMicrotask(() => { EtaRepository.prototype.replaceLines = __proto_EtaRepository_replaceLines; }); }
