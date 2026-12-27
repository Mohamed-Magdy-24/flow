import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';

Tone _directionTone(PendingDiffDirection direction) => switch (direction) {
  PendingDiffDirection.expansion => Tone.warning,
  PendingDiffDirection.restrictive => Tone.success,
  PendingDiffDirection.neutral => Tone.neutral,
  PendingDiffDirection.unknown => Tone.danger,
};

/// One line of a proposal: the path, which way access moves, before → after.
class PendingDiffRow extends StatelessWidget {
  const PendingDiffRow({super.key, required this.strings, required this.entry});

  final Strings strings;
  final PendingDiffEntry entry;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(Tk.s3),
    decoration: BoxDecoration(
      color: Palette.surfaceHover,
      border: Border.all(color: Palette.rule),
      borderRadius: BorderRadius.circular(Tk.rMd),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                entry.path,
                textDirection: TextDirection.ltr,
                style: flowText(Tk.tXs, color: Palette.muted),
              ),
            ),
            FlowBadge(
              strings(entry.direction.labelKey),
              tone: _directionTone(entry.direction),
            ),
          ],
        ),
        const SizedBox(height: Tk.s2),
        Text(
          '${strings('pendingChanges.before')}: ${entry.before}',
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
        Text(
          '${strings('pendingChanges.after')}: ${entry.after}',
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
        if (entry.reason.isNotEmpty) ...[
          const SizedBox(height: Tk.s1),
          Text(entry.reason, style: flowText(Tk.tXs, color: Palette.muted)),
        ],
      ],
    ),
  );
}

/// The whole recorded difference of a proposal, line by line.
class PendingDiffList extends StatelessWidget {
  const PendingDiffList({super.key, required this.strings, required this.diff});

  final Strings strings;
  final List<PendingDiffEntry> diff;

  @override
  Widget build(BuildContext context) {
    if (diff.isEmpty) {
      return Text(
        strings('pendingChanges.noDiff'),
        style: flowText(Tk.tSm, color: Palette.muted),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final entry in diff) ...[
          PendingDiffRow(strings: strings, entry: entry),
          const SizedBox(height: Tk.s2),
        ],
      ],
    );
  }
}
