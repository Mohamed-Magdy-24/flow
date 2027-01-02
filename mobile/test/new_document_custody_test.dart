import 'package:flutter_test/flutter_test.dart';


import 'package:flow_mobile/features/documents/presentation/dtos/new_document_draft_dto.dart';

/// His 17.7: when he uploads the paper he chooses whether it is custody or not, even for an
/// administrative paper or an advance that is not custody. The choice travels in the create body,
/// and says nothing when the paper goes on the department budget, as every paper did before.
void main() {

  group('the create body', () {
    DocumentDraft draft({required bool custody}) => DocumentDraft(
      typeCode: 'CDV',
      siteId: 's1',
      summary: 'Spare parts',
      amount: '1500',
      currency: 'EGP',
      payload: const NewDocumentFieldValuesDto({}),
      custody: custody,
    );

    test('carries the choice when the uploader ticked it', () {
      expect(draft(custody: true).toJson()['custody'], isTrue);
    });

    test('says nothing when the paper goes on the department budget, as before', () {
      expect(draft(custody: false).toJson().containsKey('custody'), isFalse);
    });
  });
}
