import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/new_document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_amount_row.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_on_behalf_tile.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_type_fields.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_type_site_pickers.dart';

/// The form card: type, location, summary, amount, the type's own
/// fields, and the save buttons. All state lives in the form; this
/// only renders it and wires callbacks.
class NewDocumentFormCard extends StatelessWidget {
  const NewDocumentFormCard({
    super.key,
    required this.t,
    required this.types,
    required this.sites,
    required this.type,
    required this.siteId,
    required this.canOnBehalf,
    required this.onBehalfSelected,
    required this.summaryController,
    required this.amountController,
    required this.currencyController,
    required this.state,
    required this.autosaved,
    required this.controllerFor,
    required this.keyFor,
    required this.errorFor,
    required this.labelFor,
    required this.onTypeChanged,
    required this.onSiteChanged,
    required this.onPickOnBehalf,
    required this.onSummaryChanged,
    required this.onAmountChanged,
    required this.onCurrencyChanged,
    required this.onFieldChanged,
    required this.onSave,
  });

  final Strings t;
  final List<DocumentTypeDto> types;
  final List<DocumentSiteDto> sites;
  final DocumentTypeDto? type;
  final String? siteId;
  final bool canOnBehalf;
  final bool onBehalfSelected;
  final TextEditingController summaryController;
  final TextEditingController amountController;
  final TextEditingController currencyController;
  final NewDocumentState state;
  final bool autosaved;
  final TextEditingController Function(String key) controllerFor;
  final GlobalKey Function(String key) keyFor;
  final String? Function(String key) errorFor;
  final String Function(NewDocumentFieldDto field) labelFor;
  final ValueChanged<String?> onTypeChanged;
  final ValueChanged<String?> onSiteChanged;
  final VoidCallback onPickOnBehalf;
  final VoidCallback onSummaryChanged;
  final VoidCallback onAmountChanged;
  final VoidCallback onCurrencyChanged;
  final void Function(NewDocumentFieldDto field) onFieldChanged;
  final void Function(bool submit) onSave;

  @override
  Widget build(BuildContext context) {
    final type = this.type;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          NewDocumentTypeSitePickers(
            t: t,
            types: types,
            sites: sites,
            type: type,
            siteId: siteId,
            onTypeChanged: onTypeChanged,
            onSiteChanged: onSiteChanged,
          ),
          if (type != null) ...[
            const SizedBox(height: Tk.s4),
            if (canOnBehalf) ...[
              NewDocumentOnBehalfTile(
                selected: onBehalfSelected,
                t: t,
                onPick: onPickOnBehalf,
              ),
              const SizedBox(height: Tk.s4),
            ],
            FlowField(
              key: keyFor('summary'),
              label: t('summaryLabel'),
              controller: summaryController,
              rtlAware: true,
              errorText: errorFor('summary'),
              onChanged: (_) => onSummaryChanged(),
            ),
            const SizedBox(height: Tk.s4),
            NewDocumentAmountRow(
              amountRequired: type.amountRequired,
              amountController: amountController,
              currencyController: currencyController,
              amountKey: keyFor('amount'),
              currencyKey: keyFor('currency'),
              amountError: errorFor('amount'),
              currencyError: errorFor('currency'),
              t: t,
              onAmountChanged: onAmountChanged,
              onCurrencyChanged: onCurrencyChanged,
            ),
            NewDocumentTypeFields(
              t: t,
              type: type,
              state: state,
              autosaved: autosaved,
              controllerFor: controllerFor,
              keyFor: keyFor,
              errorFor: errorFor,
              labelFor: labelFor,
              onFieldChanged: onFieldChanged,
              onSave: onSave,
            ),
          ],
        ],
      ),
    );
  }
}
