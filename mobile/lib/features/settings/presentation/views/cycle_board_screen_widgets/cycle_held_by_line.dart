import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// Who the running stage is held by, as the server granted it: the
/// role, any named people beside it, or nobody yet. Read-only; the
/// grant is a rule, and rules are not canvas data. The link beside
/// it is the web inspector's: it opens the rules builder prefilled
/// for this stage, to grant one person or to open the granting rule.
class CycleHeldByLine extends StatelessWidget {
  const CycleHeldByLine({
    super.key,
    required this.strings,
    required this.node,
    this.canWriteRules = false,
  });

  final Strings strings;
  final CycleEditorNodeDto node;
  final bool canWriteRules;

  @override
  Widget build(BuildContext context) {
    final role = node.grantRoleCode;
    final names = node.grantPersonNames;
    final stepId = node.grantStepId;
    if (role == null && names.isEmpty && node.stepNo == null) {
      return const SizedBox.shrink();
    }
    final parts = [
      if (role != null)
        strings('canvas.heldByRole')
            .replaceAll('{role}', strings('roles.$role')),
      if (names.isNotEmpty)
        strings('canvas.heldByNamed')
            .replaceAll('{names}', names.join(strings('canvas.nameSeparator'))),
      if (role == null && names.isEmpty) strings('canvas.heldByNobody'),
    ];
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s1),
      child: Wrap(
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: Tk.s2,
        children: [
          Text(
            '${strings('heldBy')}: ${parts.join(' · ')}',
            style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
          ),
          if (stepId != null && stepId.isNotEmpty)
            TextButton(
              onPressed: () => context.pushNamed(
                FlowRoute.access.name,
                extra: AccessArgs(
                  canAccess: false,
                  canRules: true,
                  canWriteRules: canWriteRules,
                  grantStepId: stepId,
                ),
              ),
              style: TextButton.styleFrom(
                foregroundColor: Palette.accentInk,
                padding: EdgeInsets.zero,
                minimumSize: Size.zero,
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                textStyle: flowText(Tk.tXs, w: FontWeight.w600),
              ),
              child: Text(
                strings(
                  names.isNotEmpty
                      ? 'canvas.openGrantRule'
                      : 'canvas.grantOnePerson',
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// The node editor's head: the kind, the close button, and for an
/// approval stage who prints and who the stage is granted to.
class CycleNodeEditorHeader extends StatelessWidget {
  const CycleNodeEditorHeader({
    super.key,
    required this.strings,
    required this.node,
    required this.canWriteRules,
  });

  final Strings strings;
  final CycleEditorNodeDto node;
  final bool canWriteRules;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Row(
        children: [
          Expanded(
            child: Text(
              strings('canvas.kind.${node.kind}'),
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
          ),
          RoundIconButton(
            icon: LucideIcons.x,
            tooltip: strings('cancel'),
            onPressed: () => Navigator.of(context).pop(),
          ),
        ],
      ),
      if (node.isApproval) ...[
        Text(
          strings('canvas.whoPrintsHint'),
          style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
        ),
        CycleHeldByLine(
          strings: strings,
          node: node,
          canWriteRules: canWriteRules,
        ),
      ],
    ],
  );
}
