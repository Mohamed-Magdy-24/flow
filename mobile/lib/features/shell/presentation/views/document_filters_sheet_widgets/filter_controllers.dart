import 'package:flow_mobile/features/shell/presentation/cubit/shell_state.dart';
import 'package:flow_mobile/features/shell/domain/entities/document_filter_params.dart';
import 'package:material_ui/material_ui.dart';

/// The filter sheet's text controllers, named instead of keyed.
class ShellFilterControllers {
  ShellFilterControllers()
    : createdFrom = TextEditingController(),
      createdTo = TextEditingController(),
      amountMin = TextEditingController(),
      amountMax = TextEditingController(),
      currency = TextEditingController();

  final TextEditingController createdFrom;
  final TextEditingController createdTo;
  final TextEditingController amountMin;
  final TextEditingController amountMax;
  final TextEditingController currency;

  void loadFrom(ShellState state) {
    createdFrom.text = state.filterValue('createdFrom');
    createdTo.text = state.filterValue('createdTo');
    amountMin.text = state.filterValue('amountMin');
    amountMax.text = state.filterValue('amountMax');
    currency.text = state.filterValue('currency');
  }

  /// The typed values, trimmed; the currency upper-cased as the API
  /// names it.
  DocumentFilterParams values({
    required String creatorId,
    required String handlerId,
    required String siteId,
  }) => DocumentFilterParams({
    'createdFrom': createdFrom.text.trim(),
    'createdTo': createdTo.text.trim(),
    'amountMin': amountMin.text.trim(),
    'amountMax': amountMax.text.trim(),
    'currency': currency.text.trim().toUpperCase(),
    'creatorId': creatorId,
    'handlerId': handlerId,
    'siteId': siteId,
  });

  void dispose() {
    createdFrom.dispose();
    createdTo.dispose();
    amountMin.dispose();
    amountMax.dispose();
    currency.dispose();
  }
}
