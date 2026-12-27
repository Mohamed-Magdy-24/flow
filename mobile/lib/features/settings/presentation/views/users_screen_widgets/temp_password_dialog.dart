import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The one-time temporary password after a reset, shown once to hand over.
class TempPasswordDialog extends StatelessWidget {
  const TempPasswordDialog({
    super.key,
    required this.strings,
    required this.password,
  });

  final Strings strings;
  final String password;

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Row(
      children: [
        const Icon(LucideIcons.keyRound, size: 18),
        const SizedBox(width: Tk.s2),
        Expanded(
          child: Text(
            strings('g.tempPasswordTitle'),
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
          Text(
            strings('g.tempPasswordNote'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s3),
          SelectableText(
            password,
            textDirection: TextDirection.ltr,
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
        ],
      ),
    ),
    actions: [
      FilledButton(
        onPressed: () => Navigator.pop(context),
        child: Text(strings('g.done')),
      ),
    ],
  );
}
