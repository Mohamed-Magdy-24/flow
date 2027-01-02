import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_summary_fields.dart';


import 'package:flow_mobile/features/documents/presentation/dtos/new_document_draft_dto.dart';

/// His 17.7: when he uploads the paper he chooses whether it is custody or not, even for an
/// administrative paper or an advance that is not custody. The choice travels in the create body,
/// and says nothing when the paper goes on the department budget, as every paper did before.
DocumentTypeDto typeWith({required bool amountRequired}) => DocumentTypeDto(
  code: 'CDV',
  nameAr: 'إذن صرف',
  nameEn: 'Cash voucher',
  minAttachments: 0,
  amountRequired: amountRequired,
  fields: const [],
);

Future<void> pumpFields(WidgetTester tester, {required bool amountRequired}) async {
  const t = Strings('en');
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: NewDocumentSummaryFields(
          t: t,
          type: typeWith(amountRequired: amountRequired),
          summaryController: TextEditingController(text: 'Spare parts'),
          amountController: TextEditingController(text: '1500'),
          currencyController: TextEditingController(text: 'EGP'),
          custody: false,
          onCustodyChanged: (_) {},
          keyFor: (_) => GlobalKey(),
          errorFor: (_) => null,
          onSummaryChanged: () {},
          onAmountChanged: () {},
          onCurrencyChanged: () {},
        ),
      ),
    ),
  );
}

void main() {
  const t = Strings('en');

  group('the custody choice on the upload form', () {
    testWidgets('is offered for a paper that carries money, off at first', (tester) async {
      await pumpFields(tester, amountRequired: true);
      expect(find.text(t('custodyLabel')), findsOneWidget);
      expect(find.text(t('custodyHint')), findsOneWidget);
      expect(tester.widget<Checkbox>(find.byType(Checkbox)).value, isFalse);
    });

    testWidgets('is not offered for a paper type with no amount', (tester) async {
      await pumpFields(tester, amountRequired: false);
      expect(find.byType(Checkbox), findsNothing);
      expect(find.text(t('custodyLabel')), findsNothing);
    });
  });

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
