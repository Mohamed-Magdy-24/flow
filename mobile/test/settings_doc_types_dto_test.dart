import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_definition_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

void main() {
  const strings = Strings('en');

  group('DocTypeSummaryDto', () {
    test('prints only the counts the definition carries', () {
      final type = DocTypeSummaryDto.fromDefinition(
        DocTypeDefinitionDto.fromPayload(
          SettingsPayload(
            const PayloadDto({
              'id': 't1',
              'code': 'CDV',
              'nameEn': 'Cash Voucher',
              'nameAr': 'سند صرف',
              'enabled': false,
              'steps': <Map<String, Object?>>[{}, {}],
              'formSchema': {
                'fields': <Map<String, Object?>>[{}],
              },
              'inFlight': 3,
            }),
          ),
        ),
      );
      expect(type.titleFor(false), 'CDV · Cash Voucher');
      expect(type.titleFor(true), 'CDV · سند صرف');
      expect(type.enabled, isFalse);
      expect(type.enabledLabelKey, 'docadmin.disabled');
      expect(
        type.metaLabel(strings),
        '${strings('docadmin.steps')}: 2 · '
        '${strings('docadmin.fields')}: 1 · '
        '${strings('docadmin.inFlight')}: 3',
      );
    });

    test('absent counts and a zero in-flight print nothing', () {
      final type = DocTypeSummaryDto.fromDefinition(
        DocTypeDefinitionDto.fromPayload(
          SettingsPayload(
            const PayloadDto({'id': 't2', 'code': 'INV', 'inFlight': 0}),
          ),
        ),
      );
      expect(type.enabled, isTrue);
      expect(type.metaLabel(strings), '');
      expect(type.titleFor(false), 'INV · ');
    });
  });

  group('DocTypeStepDraft', () {
    const people = [
      DocTypePersonDto(id: 'u1', fullName: 'Nadia'),
      DocTypePersonDto(id: 'u2', fullName: 'Omar'),
    ];

    test('role holders resolve against the creator for managers', () {
      expect(
        DocTypeStepDraft(roleCode: 'dept_manager').resolver,
        'creator_department_manager',
      );
      expect(
        DocTypeStepDraft(roleCode: 'factory_manager').resolver,
        'creator_factory_manager',
      );
      expect(DocTypeStepDraft(roleCode: 'cfo').resolver, 'fixed_role');
    });

    test('handing a stage to a person clears the role, and back', () {
      final step = DocTypeStepDraft(roleCode: 'dept_manager');
      step.setHolder(DocTypeStepHolder.person, people);
      expect(step.holder, DocTypeStepHolder.person);
      expect(step.assigneeUserId, 'u1');
      expect(step.assigneeName, 'Nadia');
      expect(step.roleCode, isNull);
      expect(step.toPayload()['roleCode'], isNull);
      expect(step.toPayload()['resolver'], 'fixed_role');

      step.setPerson('u2', people);
      expect(step.assigneeName, 'Omar');

      step.setHolder(DocTypeStepHolder.role, people);
      expect(step.assigneeUserId, isNull);
      expect(step.roleCode, 'accounts_manager');
    });

    test('a current assignee outside the people list stays offered', () {
      final step = DocTypeStepDraft(
        assigneeUserId: 'u9',
        assigneeName: 'Gone Person',
      );
      final options = step.personOptions(people);
      expect(options.first.value, 'u9');
      expect(options.first.label, 'Gone Person');
      expect(options.length, 3);
    });

    test('unknown wire values read as the plain stage', () {
      final step = DocTypeStepDraft.fromPayload(
        SettingsPayload(
          const PayloadDto({'actionKind': 'mystery', 'returnTo': 'nowhere'}),
        ),
      );
      expect(step.action, DocTypeStepAction.approve);
      expect(step.returnTo, DocTypeStepReturn.creator);
    });
  });

  group('field and slot drafts', () {
    test('a select field needs options and keeps its label key', () {
      final field = DocTypeFieldDraft(
        SettingsPayload(
          const PayloadDto({
            'key': 'currency',
            'labelEn': 'Currency',
            'labelAr': 'العملة',
            'type': 'select',
            'required': true,
            'labelKey': 'custom.currency',
            'options': ['EGP', 'USD'],
            'maxLength': 3,
          }),
        ),
      );
      expect(field.isValid, isTrue);
      expect(field.toPayload()['options'], ['EGP', 'USD']);
      expect(field.toPayload()['labelKey'], 'custom.currency');
      expect(field.toPayload()['maxLength'], 3);
      field.options.text = ' , ';
      expect(field.isValid, isFalse);
    });

    test('a new field derives its label key and defaults its labels', () {
      final field = DocTypeFieldDraft(
        SettingsPayload(const PayloadDto({'key': 'note'})),
      );
      expect(field.labelEn.text, 'note');
      expect(field.toPayload()['labelKey'], 'custom.note');
      expect(field.toPayload().containsKey('options'), isFalse);
    });

    test('a slot key is trimmed and lower-cased on save', () {
      final slot = AttachmentSlotDraft.blank(2);
      slot.key.text = '  Receipt ';
      slot.nameEn.text = 'Receipt';
      expect(slot.toPayload()['key'], 'receipt');
      expect(slot.toPayload()['required'], isTrue);
    });
  });
}
