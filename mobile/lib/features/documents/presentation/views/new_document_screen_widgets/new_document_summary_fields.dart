import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_amount_row.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_custody_choice.dart';

/// The summary field and the amount row of the new-document form.
class NewDocumentSummaryFields extends StatelessWidget {
  const NewDocumentSummaryFields({
    super.key,
    required this.t,
    required this.type,
    required this.summaryController,
    required this.amountController,
    required this.currencyController,
    required this.custody,
    required this.onCustodyChanged,
    required this.keyFor,
    required this.errorFor,
    required this.onSummaryChanged,
    required this.onAmountChanged,
    required this.onCurrencyChanged,
  });

  final Strings t;
  final DocumentTypeDto type;
  final TextEditingController summaryController;
  final TextEditingController amountController;
  final TextEditingController currencyController;
  final bool custody;
  final ValueChanged<bool> onCustodyChanged;
  final GlobalKey Function(String key) keyFor;
  final String? Function(String key) errorFor;
  final VoidCallback onSummaryChanged;
  final VoidCallback onAmountChanged;
  final VoidCallback onCurrencyChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      FlowField(
        key: keyFor('summary'),
        label: t('summaryLabel'),
        required: true,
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
      // His 17.7: the choice is made here, when the paper is uploaded, and only for a paper that
      // carries money — a type with no amount has nothing to be custody of.
      if (type.amountRequired) ...[
        const SizedBox(height: Tk.s4),
        NewDocumentCustodyChoice(
          t: t,
          custody: custody,
          onChanged: onCustodyChanged,
        ),
      ],
    ],
  );
}
