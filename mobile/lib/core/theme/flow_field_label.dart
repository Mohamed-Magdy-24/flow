import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/text_styles.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

/// A field's label with its required or optional marking: an asterisk and a
/// spoken "required", or the word Optional, never colour alone.
class FlowFieldLabel extends StatelessWidget {
  const FlowFieldLabel({
    super.key,
    required this.label,
    this.required = false,
    this.optional = false,
  });

  final String label;
  final bool required;
  final bool optional;

  @override
  Widget build(BuildContext context) {
    final strings = Strings(Localizations.localeOf(context).languageCode);
    final spoken = required
        ? strings('common.required')
        : optional
        ? strings('common.optional')
        : null;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.baseline,
      textBaseline: TextBaseline.alphabetic,
      children: [
        Flexible(
          child: Semantics(
            label: spoken == null ? label : '$label, $spoken',
            excludeSemantics: true,
            child: Text(
              label,
              style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
            ),
          ),
        ),
        if (required) ...[
          const SizedBox(width: 2),
          Text(
            '*',
            style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.danger),
          ),
        ] else if (optional) ...[
          const SizedBox(width: Tk.s2),
          Text(
            strings('common.optional'),
            style: flowText(Tk.tXs, color: Palette.subtle),
          ),
        ],
      ],
    );
  }
}
