import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// One labelled field of a PIN form: a password or six digits.
class PinField extends StatelessWidget {
  const PinField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.obscure = false,
  });

  final String label;
  final String value;
  final ValueChanged<String> onChanged;
  final bool obscure;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s3),
    child: FlowField(
      label: label,
      required: true,
      initialValue: value,
      obscure: obscure,
      maxLength: obscure ? null : 6,
      onChanged: onChanged,
    ),
  );
}

/// The hint, the fields, and the two buttons of an open step.
class PinForm extends StatelessWidget {
  const PinForm({
    super.key,
    required this.strings,
    required this.hint,
    required this.label,
    required this.fields,
    required this.busy,
    required this.ready,
    required this.onSubmit,
    required this.onCancel,
  });

  final Strings strings;
  final String hint;
  final String label;
  final List<Widget> fields;
  final bool busy;
  final bool ready;
  final VoidCallback onSubmit;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(hint, style: flowText(Tk.tXs, color: Palette.muted)),
      const SizedBox(height: Tk.s3),
      ...fields,
      Row(
        children: [
          FilledButton(
            onPressed: ready && !busy ? onSubmit : null,
            child: Text(label),
          ),
          const SizedBox(width: Tk.s2),
          TextButton(
            onPressed: busy ? null : onCancel,
            child: Text(strings('account.pinCancel')),
          ),
        ],
      ),
    ],
  );
}
