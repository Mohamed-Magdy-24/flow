import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/doc_type_editor_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_definition_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

void main() {
  const strings = Strings('en');

  group('DocTypeEditorDraft', () {
    DocTypeEditorDraft loadedDraft() {
      final draft = DocTypeEditorDraft();
      draft.applyData(
        DocTypeEditorData(
          const ['standard_user', 'dept_manager'],
          DocTypeDefinitionDto.fromPayload(
            SettingsPayload(
              const PayloadDto({
                'code': 'CDV',
                'nameEn': 'Cash Voucher',
                'nameAr': 'سند صرف',
                'enabled': true,
                'terminalState': 'AT_PURCHASING',
                'creatorRoles': ['standard_user'],
                'minAttachments': 1,
                'inFlight': 2,
                'formSchema': {
                  'amountRequired': true,
                  'fields': [
                    {
                      'key': 'amount',
                      'labelEn': 'Amount',
                      'labelAr': 'المبلغ',
                      'type': 'number',
                    },
                  ],
                },
                'steps': [
                  {
                    'roleCode': 'dept_manager',
                    'actionKind': 'approve',
                    'returnTo': 'creator',
                    'requiresSignature': true,
                  },
                ],
                'attachmentSlots': [
                  {'key': 'receipt', 'nameEn': 'Receipt', 'required': true},
                ],
                'statuses': [
                  {'code': 'DRAFT', 'nameEn': 'Draft', 'nameAr': 'مسودة'},
                ],
              }),
            ),
          ),
          const [DocTypePersonDto(id: 'u1', fullName: 'Nadia')],
        ),
      );
      return draft;
    }

    test('applying a definition fills the draft and its save body', () {
      final draft = loadedDraft();
      expect(draft.code.text, 'CDV');
      expect(draft.amountRequired, isTrue);
      expect(draft.terminal, DocTypeTerminalState.atPurchasing);
      expect(draft.inFlight, 2);
      expect(draft.isValid(creating: false), isTrue);
      expect(draft.titleFor(strings, creating: false), 'CDV · Cash Voucher');

      final body = draft.saveBody();
      expect(body.terminalState, 'AT_PURCHASING');
      expect(body.minAttachments, 1);
      expect(body.steps.single.resolver, 'creator_department_manager');
      expect(body.steps.single.requiresSignature, isTrue);
      expect(body.fields.single.key.text, 'amount');
      expect(body.attachmentSlots.single.key.text, 'receipt');
      expect(body.statuses.single.code, 'DRAFT');
    });

    test('creating needs a code, both names, creators and unique fields', () {
      final draft = DocTypeEditorDraft();
      expect(draft.isValid(creating: true), isFalse);
      draft.code.text = 'XVR';
      draft.nameEn.text = 'Extra Voucher';
      draft.nameAr.text = 'سند إضافي';
      expect(draft.isValid(creating: true), isTrue);
      draft.fields = [
        DocTypeFieldDraft(
          SettingsPayload(
            const PayloadDto({'key': 'note', 'labelEn': 'N', 'labelAr': 'ن'}),
          ),
        ),
        DocTypeFieldDraft(
          SettingsPayload(
            const PayloadDto({'key': 'note', 'labelEn': 'N', 'labelAr': 'ن'}),
          ),
        ),
      ];
      expect(draft.fieldsValid, isFalse);
      expect(draft.isValid(creating: true), isFalse);
    });

    test('approval fields and template extensions have typed defaults', () {
      expect(ApprovalField.defaults, ['amount', 'currency', 'summary']);
      expect(DocTypeEditorDraft().approvalFields, ApprovalField.defaults);
      expect(loadedDraft().approvalFields, ApprovalField.defaults);
      expect(TemplateFileExtension.allowed, ['pdf', 'png', 'jpg', 'jpeg']);
    });

    test('moving a row swaps it and stops at both ends', () {
      expect(DocTypeEditorDraft.moved(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
      expect(DocTypeEditorDraft.moved(['a', 'b'], 0, -1), ['a', 'b']);
      expect(DocTypeEditorDraft.moved(['a', 'b'], 1, 1), ['a', 'b']);
    });
  });
}
