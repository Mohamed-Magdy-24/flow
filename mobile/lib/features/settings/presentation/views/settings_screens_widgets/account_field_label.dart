import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';

/// The small muted label above a read-only account value.
class AccountFieldLabel extends StatelessWidget {
  const AccountFieldLabel(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2),
      child: Text(
        text,
        style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
      ),
    );
  }
}

/// A row of neutral badges, or the empty line when there is nothing to
/// badge.
class AccountChips extends StatelessWidget {
  const AccountChips({super.key, required this.items, required this.empty});

  final List<String> items;
  final String empty;

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) {
      return Text(empty, style: flowText(Tk.tXs, color: Palette.muted));
    }
    return Wrap(
      spacing: Tk.s2,
      runSpacing: Tk.s2,
      children: [for (final item in items) FlowBadge(item, tone: Tone.neutral)],
    );
  }
}
