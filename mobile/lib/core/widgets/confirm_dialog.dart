import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// A yes/no confirmation in the product's own words.
class ConfirmDialog extends StatelessWidget {
  const ConfirmDialog({
    super.key,
    required this.strings,
    required this.icon,
    required this.title,
    required this.body,
    this.danger = false,
  });

  final Strings strings;
  final IconData icon;
  final String title;
  final String body;
  final bool danger;

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Row(
      children: [
        Icon(icon, size: 18, color: danger ? Palette.danger : Palette.text),
        const SizedBox(width: Tk.s2),
        Expanded(
          child: Text(title, style: flowText(Tk.tLg, w: FontWeight.w600)),
        ),
      ],
    ),
    content: SingleChildScrollView(
      child: Text(
        body,
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context, false),
        child: Text(strings('cancel')),
      ),
      FilledButton(
        onPressed: () => Navigator.pop(context, true),
        child: Text(strings('g.done')),
      ),
    ],
  );
}

Future<bool> confirmDialog(
  BuildContext context,
  Strings t, {
  required IconData icon,
  required String title,
  required String body,
  bool danger = false,
}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (_) => ConfirmDialog(
      strings: t,
      icon: icon,
      title: title,
      body: body,
      danger: danger,
    ),
  );
  return ok == true;
}

/// One tappable action row inside a card: icon, label, chevron.
class ActionTile extends StatelessWidget {
  const ActionTile({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.danger = false,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool danger;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(Tk.rMd),
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: Tk.s3),
      child: Row(
        children: [
          Icon(icon, size: 18, color: danger ? Palette.danger : Palette.text),
          const SizedBox(width: Tk.s3),
          Expanded(
            child: Text(
              label,
              style: flowText(
                Tk.tSm,
                w: FontWeight.w500,
                color: danger ? Palette.danger : Palette.text,
              ),
            ),
          ),
          Icon(LucideIcons.chevronRight, size: 16, color: Palette.subtle),
        ],
      ),
    ),
  );
}
