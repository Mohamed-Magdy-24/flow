import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_payload_rows.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_payload_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_validation_dto.dart';

void main() {
  const t = Strings('en');

  group('new document DTOs', () {
    const typePayload = PayloadDto({
      'code': 'PR',
      'nameEn': 'Purchase request',
      'nameAr': 'طلب شراء',
      'minAttachments': 2,
      'formSchema': {
        'amountRequired': true,
        'fields': [
          {
            'key': 'reason',
            'type': 'text',
            'required': true,
            'labelEn': 'Reason',
          },
          {
            'key': 'kind',
            'type': 'select',
            'options': ['urgent', 'normal'],
            'labelKey': 'forms.kind',
          },
          {'key': 'qty', 'type': 'number'},
        ],
      },
    });

    test('type DTO parses its form schema', () {
      final type = DocumentTypeDto.fromPayload(typePayload);
      expect(type.code, 'PR');
      expect(type.name(t), 'Purchase request');
      expect(type.minAttachments, 2);
      expect(type.amountRequired, isTrue);
      expect(type.fields.map((field) => field.key), ['reason', 'kind', 'qty']);
      expect(type.fields[1].type, NewDocumentFieldType.select);
      expect(type.fields[1].options, ['urgent', 'normal']);
      expect(type.fields.first.label(t, onMissingLabel: () {}), 'Reason');
    });

    test('missing field label stays empty and reports itself', () {
      const field = NewDocumentFieldDto(
        key: 'mystery',
        type: NewDocumentFieldType.text,
        required: false,
        options: [],
        payload: PayloadDto.empty(),
        labelKey: 'forms.nope',
      );
      var reported = false;
      expect(field.label(t, onMissingLabel: () => reported = true), '');
      expect(reported, isTrue);
    });

    test('validation refuses under each field, Arabic digits read', () {
      final type = DocumentTypeDto.fromPayload(typePayload);
      final invalid = NewDocumentValidationDto.check(
        type: type,
        summary: 'ab',
        amountText: '',
        currencyText: 'EGP',
        values: const {'qty': 'many'},
      );
      expect(invalid.isValid, isFalse);
      expect(invalid.errors['summary'], 'errors.field.invalid');
      expect(invalid.errors['amount'], 'errors.field.required');
      expect(invalid.errors['reason'], 'errors.field.required');
      expect(invalid.errors['qty'], 'errors.field.invalid');
      expect(invalid.firstField, 'summary');

      final valid = NewDocumentValidationDto.check(
        type: type,
        summary: 'Spare parts',
        amountText: '١٢٣.٤٥',
        currencyText: 'egp',
        values: const {'reason': 'Line stopped', 'qty': '٤'},
      );
      expect(valid.isValid, isTrue);
    });

    test('error label prefers local, then the server reason', () {
      expect(
        newDocumentErrorLabel(
          'summary',
          localErrors: const {'summary': 'errors.field.required'},
          serverFieldErrors: const {'summary': 'invalid'},
          t: t,
        ),
        t('errors.field.required'),
      );
      expect(
        newDocumentErrorLabel(
          'summary',
          localErrors: const {},
          serverFieldErrors: const {'summary': 'unknown_reason'},
          t: t,
        ),
        t('errors.field.invalid'),
      );
      expect(
        newDocumentErrorLabel(
          'summary',
          localErrors: const {},
          serverFieldErrors: const {},
          t: t,
        ),
        isNull,
      );
    });

    test('field payload trims, drops blanks, numbers stay numbers', () {
      final type = DocumentTypeDto.fromPayload(typePayload);
      const values = {'reason': '  Line stopped ', 'kind': '', 'qty': '٤'};
      final payload = newDocumentFieldPayload(
        fields: type.fields,
        valueOf: (key) => values[key],
      );
      expect(payload.string('reason'), 'Line stopped');
      expect(payload.hasValue('kind'), isFalse);
      expect(payload.number('qty'), 4);

      final unparsed = newDocumentFieldPayload(
        fields: type.fields,
        valueOf: (key) => key == 'qty' ? 'many' : null,
      );
      expect(unparsed.string('qty'), 'many');
    });

    test('payload rows skip what is not an object row', () {
      expect(payloadRows(null), isEmpty);
      expect(payloadRows('nope'), isEmpty);
      final rows = payloadRows([
        {'id': 'a'},
        'junk',
        7,
        {'id': 'b'},
      ]);
      expect(rows.map((row) => row.string('id')), ['a', 'b']);
    });

    test('site DTO reads the default location', () {
      const site = PayloadDto({
        'id': 's1',
        'nameEn': 'Factory',
        'isDefault': true,
      });
      final dto = DocumentSiteDto.fromPayload(site);
      expect(dto.id, 's1');
      expect(dto.isDefault, isTrue);
      expect(dto.name(t), 'Factory');
    });
  });
}
