import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Asks for a block of text (reason, note, announcement). Returns null when
/// cancelled.
Future<List<String>?> askFields(
  BuildContext context,
  Strings t, {
  required IconData icon,
  required String title,
  String? body,
  required List<String> labels,
  int minLen = 1,
}) {
  return showDialog<List<String>>(
    context: context,
    builder: (_) => AskFieldsDialog(
      strings: t,
      icon: icon,
      title: title,
      body: body,
      labels: labels,
      minLen: minLen,
    ),
  );
}

/// The ask-fields dialog, owning one controller per label.
class AskFieldsDialog extends StatefulWidget {
  const AskFieldsDialog({
    super.key,
    required this.strings,
    required this.icon,
    required this.title,
    required this.labels,
    this.body,
    this.minLen = 1,
  });

  final Strings strings;
  final IconData icon;
  final String title;
  final String? body;
  final List<String> labels;
  final int minLen;

  @override
  State<AskFieldsDialog> createState() => _AskFieldsDialogState();
}

class _AskFieldsDialogState extends State<AskFieldsDialog> {
  late final _controllers = [
    for (final _ in widget.labels) TextEditingController(),
  ];

  bool get _canSend => _controllers.first.text.trim().length >= widget.minLen;

  @override
  void dispose() {
    for (final controller in _controllers) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.strings;
    return AlertDialog(
      title: Row(
        children: [
          Icon(widget.icon, size: 18),
          const SizedBox(width: Tk.s2),
          Expanded(
            child: Text(
              widget.title,
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
          ),
        ],
      ),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (widget.body case final String body)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: Text(
                  body,
                  style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                ),
              ),
            for (var i = 0; i < widget.labels.length; i++)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: FlowField(
                  label: widget.labels[i],
                  controller: _controllers[i],
                  rtlAware: true,
                  onChanged: (_) => setState(() {}),
                ),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(t('cancel')),
        ),
        FilledButton(
          onPressed: _canSend
              ? () => Navigator.pop(context, [
                  for (final controller in _controllers) controller.text.trim(),
                ])
              : null,
          child: Text(t('g.send')),
        ),
      ],
    );
  }
}
