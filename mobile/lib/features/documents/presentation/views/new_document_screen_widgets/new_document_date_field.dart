import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';

/// A date-typed field.
///
/// Two values, on purpose. The controller the form submits holds the
/// ISO calendar day the server stores, and the text the person reads
/// is the app's own date shape - ١٤/١٢/٢٠٢٦ in Arabic, 14 Dec 2026 in
/// English, day and month padded. Showing the raw 2026-12-31 here is
/// what the web fixed on its own date fields: a paper then carries
/// one date in the reader's format and another as a machine string,
/// and the reader has to work out whether they are the same kind of
/// thing.
class NewDocumentDateField extends StatefulWidget {
  const NewDocumentDateField({
    super.key,
    required this.label,
    required this.controller,
  });

  final String label;
  final TextEditingController controller;

  @override
  State<NewDocumentDateField> createState() => _NewDocumentDateFieldState();
}

class _NewDocumentDateFieldState extends State<NewDocumentDateField> {
  final _shown = TextEditingController();

  @override
  void initState() {
    super.initState();
    _shown.text = _read(widget.controller.text);
    // An autosaved draft restored after this field was built writes
    // the controller from outside; the shown date follows it.
    widget.controller.addListener(_syncShown);
  }

  void _syncShown() {
    final next = _read(widget.controller.text);
    if (_shown.text != next && mounted) setState(() => _shown.text = next);
  }

  String _read(String text) {
    final date = DateTime.tryParse(text);
    return date == null
        ? ''
        : formatDate(date, isAr: context.read<LocaleCubit>().state.isAr);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_syncShown);
    _shown.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isAr = context.watch<LocaleCubit>().state.isAr;
    return Semantics(
      button: true,
      child: GestureDetector(
        onTap: () async {
          final date = await showDatePicker(
            context: context,
            initialDate: DateTime.now(),
            firstDate: DateTime(2020),
            lastDate: DateTime(2100),
          );
          if (date == null) return;
          widget.controller.text = isoDate(date);
          setState(() => _shown.text = formatDate(date, isAr: isAr));
        },
        child: AbsorbPointer(
          child: FlowField(label: widget.label, controller: _shown),
        ),
      ),
    );
  }
}
