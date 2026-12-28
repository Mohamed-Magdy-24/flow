import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The live-check border around a flagged card (#3): red for an
/// error, amber for a warning, nothing for a clean card.
class CycleIssueBorder extends StatelessWidget {
  const CycleIssueBorder({
    super.key,
    required this.issueIsError,
    required this.child,
  });

  final bool? issueIsError;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (issueIsError == null) return child;
    return DecoratedBox(
      decoration: BoxDecoration(
        border: Border.all(
          color: issueIsError! ? Palette.danger : Palette.warning,
          width: 2,
        ),
        borderRadius: BorderRadius.circular(Tk.rLg),
      ),
      child: child,
    );
  }
}

/// The owner's initials disc, as the web node draws its avatar.
class CycleOwnerAvatar extends StatelessWidget {
  const CycleOwnerAvatar({super.key, required this.initials});

  final String initials;

  @override
  Widget build(BuildContext context) => Container(
    width: 28,
    height: 28,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      color: Palette.surfaceHover,
      shape: BoxShape.circle,
    ),
    child: Text(
      initials,
      style: flowText(Tk.t2xs, w: FontWeight.w700, color: Palette.muted),
    ),
  );
}

/// A trigger or action card: not a stage, but part of the definition,
/// listed with its editor so nothing on the board is web-only.
class CycleOtherNodeCard extends StatelessWidget {
  const CycleOtherNodeCard({
    super.key,
    required this.strings,
    required this.label,
    required this.kind,
    required this.onEdit,
    this.issueIsError,
    this.commentCount = 0,
  });

  final Strings strings;
  final String label;
  final String kind;
  final VoidCallback onEdit;
  final bool? issueIsError;
  final int commentCount;

  @override
  Widget build(BuildContext context) => PageIn(
    child: Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: CycleIssueBorder(
        issueIsError: issueIsError,
        child: FlowCard(
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(label, style: flowText(Tk.tMd, w: FontWeight.w600)),
                    Text(
                      strings('canvas.kind.$kind'),
                      style: flowText(Tk.tXs, color: Palette.muted),
                    ),
                  ],
                ),
              ),
              if (commentCount > 0)
                FlowBadge(
                  '${strings('canvasNodeComments')} · ${Strings.ltr('$commentCount')}',
                ),
              RoundIconButton(
                icon: LucideIcons.pencil,
                tooltip: strings('common.edit'),
                onPressed: onEdit,
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
