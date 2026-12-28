import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta_draft.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_eta_entry_form.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets('receiver and line entry saves a typed draft (#34)', (
    tester,
  ) async {
    const t = Strings('en');
    EtaInvoiceDraft? saved;
    const eta = PaperEta(
      profileConfigured: true,
      siteId: 'site-1',
      paperStatus: 'DRAFT',
      receiver: null,
      lines: [],
      documentStatus: null,
      environment: null,
      etaUuid: null,
      signed: false,
    );
    await tester.pumpWidget(
      MaterialApp(
        theme: flowTheme(),
        home: Scaffold(
          body: SingleChildScrollView(
            child: PaperEtaEntryForm(
              t: t,
              eta: eta,
              taxCodes: const [
                EtaTaxCode(
                  code: 'T1',
                  subtype: 'V009',
                  rate: '14.00000',
                  active: true,
                ),
              ],
              busy: false,
              onSave: (draft) => saved = draft,
            ),
          ),
        ),
      ),
    );

    Future<void> fill(String label, String value) async {
      final field = find.descendant(
        of: find.byWidgetPredicate(
          (widget) => widget is FlowField && widget.label == label,
        ),
        matching: find.byType(TextField),
      );
      await tester.ensureVisible(field);
      await tester.enterText(field, value);
    }

    await fill(t('etaReceiverId'), '123456789');
    await fill(t('etaReceiverName'), 'Acme');
    await fill(t('etaInvoiceDate'), '2026-12-28');
    await fill(t('etaGovernate'), 'Cairo');
    await fill(t('etaRegionCity'), 'Nasr City');
    await fill(t('etaStreet'), 'Main');
    await fill(t('etaBuildingNumber'), '1');
    await fill(t('etaLineDescription'), 'Cartons');
    await fill(t('etaItemCode'), '123');
    await fill(t('etaUnitType'), 'EA');
    await fill(t('etaQuantity'), '10');
    await fill(t('etaUnitPrice'), '100');

    final taxPicker = find.widgetWithText(
      DropdownButtonFormField<String>,
      t('etaTaxLabel'),
    );
    await tester.ensureVisible(taxPicker);
    await tester.pumpAndSettle();
    await tester.tap(find.byType(DropdownButton<String>).last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('T1 / V009 · 14.00000%').last);
    await tester.pumpAndSettle();

    final save = find.widgetWithText(FilledButton, t('etaSaveData'));
    await tester.ensureVisible(save);
    await tester.tap(save);
    await tester.pump();

    expect(saved, isNotNull);
    expect(saved!.receiver.name, 'Acme');
    expect(saved!.receiver.type, 'B');
    expect(saved!.invoiceDate, '2026-12-28');
    expect(saved!.lines.single.description, 'Cartons');
    expect(saved!.lines.single.taxCode, 'T1');
    expect(saved!.lines.single.taxSubtype, 'V009');
    final body = saved!.toJson();
    expect((body['lines']! as List<Object?>).length, 1);
  });
}
