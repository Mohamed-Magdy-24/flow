import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The amount and its currency, side by side.
class NewDocumentAmountRow extends StatelessWidget {
  const NewDocumentAmountRow({
    super.key,
    required this.amountRequired,
    required this.amountController,
    required this.currencyController,
    required this.amountKey,
    required this.currencyKey,
    required this.amountError,
    required this.currencyError,
    required this.t,
    required this.onAmountChanged,
    required this.onCurrencyChanged,
  });

  final bool amountRequired;
  final TextEditingController amountController;
  final TextEditingController currencyController;
  final GlobalKey amountKey;
  final GlobalKey currencyKey;
  final String? amountError;
  final String? currencyError;
  final Strings t;
  final VoidCallback onAmountChanged;
  final VoidCallback onCurrencyChanged;

  @override
  Widget build(BuildContext context) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Expanded(
        flex: 2,
        child: FlowField(
          key: amountKey,
          label: t('amount'),
          required: amountRequired,
          optional: !amountRequired,
          controller: amountController,
          keyboard: const TextInputType.numberWithOptions(decimal: true),
          errorText: amountError,
          onChanged: (_) => onAmountChanged(),
        ),
      ),
      const SizedBox(width: Tk.s3),
      Expanded(
        child: FlowField(
          key: currencyKey,
          label: t('currencyLabel'),
          optional: true,
          controller: currencyController,
          errorText: currencyError,
          onChanged: (_) => onCurrencyChanged(),
        ),
      ),
    ],
  );
}
