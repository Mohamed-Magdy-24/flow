import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/data/dtos/paper_eta_dto.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta_draft.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('ETA panel state follows the built document (#34)', () {
    final eta = paperEtaFromPayload(
      PayloadDto.fromDynamic({
        'profileConfigured': true,
        'paper': {'siteId': 'site-1', 'status': 'DRAFT'},
        'receiver': {
          'receiverType': 'B',
          'receiverName': 'Acme',
          'receiverId': '123456789',
          'governate': 'Cairo',
          'regionCity': 'Nasr City',
          'street': 'Main',
          'buildingNumber': '1',
          'floor': '2',
          'invoiceDate': '2026-12-28',
          'paymentTerms': 'Net 30',
        },
        'lines': [
          {
            'description': 'Cartons',
            'itemType': 'EGS',
            'itemCode': '123',
            'unitType': 'EA',
            'quantity': '10',
            'unitPrice': '100',
            'taxCode': 'T1',
            'taxSubtype': 'V009',
            'internalCode': 'keep-me',
          },
        ],
        'document': {
          'status': 'generated',
          'environment': 'preproduction',
          'etaUuid': null,
          'signed': false,
        },
      }),
    );
    expect(eta.hasData, isTrue);
    expect(eta.canGenerate, isTrue);
    expect(eta.canSign, isTrue);
    expect(eta.canSubmit, isFalse);
    expect(eta.canEditData, isTrue);
    expect(eta.siteId, 'site-1');
    expect(eta.receiver?.name, 'Acme');
    expect(eta.lines.single.description, 'Cartons');
    expect(eta.lines.single.taxKey, 'T1|V009');
  });

  test('no profile or no data cannot generate or edit', () {
    final eta = paperEtaFromPayload(
      PayloadDto.fromDynamic({
        'profileConfigured': false,
        'paper': {'siteId': 'site-1', 'status': 'DRAFT'},
        'lines': <Object?>[],
      }),
    );
    expect(eta.canGenerate, isFalse);
    expect(eta.canEditData, isFalse);
    expect(eta.documentStatus, isNull);
  });

  test('a signed document or a moving paper cannot edit data', () {
    PaperEta eta(String paperStatus, String? documentStatus) =>
        paperEtaFromPayload(
          PayloadDto.fromDynamic({
            'profileConfigured': true,
            'paper': {'siteId': 'site-1', 'status': paperStatus},
            'lines': <Object?>[],
            'document': documentStatus == null
                ? null
                : {'status': documentStatus, 'signed': true},
          }),
        );
    expect(eta('DRAFT', 'signed').canEditData, isFalse);
    expect(eta('IN_REVIEW', null).canEditData, isFalse);
    expect(eta('RETURNED', null).canEditData, isTrue);
  });

  test('the entry draft sends the web body, trimmed, optionals nulled', () {
    const draft = EtaInvoiceDraft(
      receiver: EtaReceiver(
        type: 'B',
        id: ' 123456789 ',
        name: ' Acme ',
        governate: 'Cairo',
        regionCity: 'Nasr City',
        street: 'Main',
        buildingNumber: '1',
        postalCode: ' ',
        floor: '2',
        invoiceDate: '2026-12-28',
        paymentTerms: '',
      ),
      invoiceDate: '2026-12-28',
      paymentTerms: ' ',
      lines: [
        EtaLine(
          description: ' Cartons ',
          itemType: 'EGS',
          itemCode: '123',
          unitType: 'EA',
          quantity: '10',
          unitPrice: '100',
          discountRate: '',
          taxCode: 'T1',
          taxSubtype: 'V009',
          internalCode: 'keep-me',
        ),
      ],
    );
    final body = draft.toJson();
    final receiver = body['receiver']! as Map<String, Object?>;
    expect(receiver['id'], '123456789');
    expect(receiver['name'], 'Acme');
    final address = receiver['address']! as Map<String, Object?>;
    expect(address['country'], 'EG');
    expect(address['postalCode'], isNull);
    // Entered on the web, carried through a phone save untouched.
    expect(address['floor'], '2');
    expect(body['paymentTerms'], isNull);
    final line =
        (body['lines']! as List<Object?>).single! as Map<String, Object?>;
    expect(line['description'], 'Cartons');
    expect(line['discountRate'], isNull);
    expect(line['taxCode'], 'T1');
    expect(line['taxSubtype'], 'V009');
    expect(line['internalCode'], 'keep-me');
  });

  test('tax codes and attempts parse at the boundary', () {
    final code = etaTaxCodeFromPayload(
      PayloadDto.fromDynamic({
        'code': 'T1',
        'subtype': 'V009',
        'rate': '14.00000',
        'active': true,
      }),
    );
    expect(code.key, 'T1|V009');
    expect(code.active, isTrue);
    final attempt = etaAttemptFromPayload(
      PayloadDto.fromDynamic({
        'outcome': 'rejected',
        'httpStatus': 422,
        'etaUuid': null,
        'errorCode': 'BadDocument',
      }),
    );
    expect(attempt.outcome, 'rejected');
    expect(attempt.httpStatus, '422');
    expect(attempt.errorCode, 'BadDocument');
  });
}
