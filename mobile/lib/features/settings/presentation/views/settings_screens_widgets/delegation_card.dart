import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';

/// One delegation: who approves for whom, whether it is live, the
/// window it covers, and deleting it.
class DelegationCard extends StatelessWidget {
  const DelegationCard({
    super.key,
    required this.strings,
    required this.delegation,
    required this.onDelete,
  });

  final Strings strings;
  final DelegationDto delegation;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            DelegationNamesRow(strings: strings, delegation: delegation),
            const SizedBox(height: Tk.s1),
            DelegationWindowRow(strings: strings, delegation: delegation),
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: TextButton(
                onPressed: onDelete,
                child: Text(strings('delete')),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Who approves for whom, with the live badge at the end.
class DelegationNamesRow extends StatelessWidget {
  const DelegationNamesRow({
    super.key,
    required this.strings,
    required this.delegation,
  });

  final Strings strings;
  final DelegationDto delegation;

  @override
  Widget build(BuildContext context) {
    // Two names with an arrow between them, and both names are usually
    // Latin even on an Arabic screen. Laid out left to right, an Arabic
    // reader takes the rightmost name first and reads the delegation
    // backwards. The row follows the reader's direction, and each name
    // is its own run so a Latin name keeps its own order inside it.
    final direction = strings.isAr ? TextDirection.rtl : TextDirection.ltr;
    return Row(
      children: [
        Expanded(
          child: Row(
            textDirection: direction,
            children: [
              Flexible(
                child: Text(
                  delegation.delegatorName,
                  textDirection: direction,
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
              Text(
                delegation.arrowFor(strings),
                style: flowText(Tk.tMd, color: Palette.muted),
              ),
              Flexible(
                child: Text(
                  delegation.delegateName,
                  textDirection: direction,
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
            ],
          ),
        ),
        FlowBadge(delegation.activeLabel(strings), tone: delegation.activeTone),
      ],
    );
  }
}

/// The window the delegation covers, start to end.
class DelegationWindowRow extends StatelessWidget {
  const DelegationWindowRow({
    super.key,
    required this.strings,
    required this.delegation,
  });

  final Strings strings;
  final DelegationDto delegation;

  @override
  Widget build(BuildContext context) {
    final direction = strings.isAr ? TextDirection.rtl : TextDirection.ltr;
    // Two dates in one string, with an arrow between them, is a
    // bidi trap: the arrow is a neutral between two number runs,
    // so it resolves to right-to-left and the whole line
    // reverses - the end date lands where the start date belongs.
    // Each date is its own run inside a row that follows the
    // reader's direction, which is what the web does: in Arabic
    // the start date is the rightmost thing in the cell, so an
    // Arabic reader meets it first and the end date last. Each
    // date keeps its own language's direction too, so its own
    // parts stay in order - day, then the clock, then ص or م.
    return Row(
      mainAxisSize: MainAxisSize.min,
      textDirection: direction,
      children: [
        Text(
          delegation.startsLabel,
          textDirection: direction,
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        Text(
          delegation.arrowFor(strings),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        Text(
          delegation.endsLabel,
          textDirection: direction,
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
      ],
    );
  }
}
