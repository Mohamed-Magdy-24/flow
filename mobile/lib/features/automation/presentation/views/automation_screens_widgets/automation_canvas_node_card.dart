import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_dto.dart';

/// One card on the canvas: its kind's mark, its name, and the kind's word.
/// A card the test route walked wears the accent; the card being read
/// wears the stronger line. Colours are the palette's, as everywhere.
class AutomationCanvasNodeCard extends StatelessWidget {
  const AutomationCanvasNodeCard({
    super.key,
    required this.node,
    required this.onTap,
  });

  final AutomationCanvasNodeDto node;
  final VoidCallback onTap;

  IconData get _icon => switch (node.kind) {
    'trigger' => LucideIcons.play,
    'condition' => LucideIcons.gitBranch,
    'action' => LucideIcons.zap,
    'wait' => LucideIcons.clock,
    'loop' => LucideIcons.repeat,
    'end' => LucideIcons.flag,
    _ => LucideIcons.workflow,
  };

  @override
  Widget build(BuildContext context) => Material(
    color: node.simulated ? Palette.accentSoft : Palette.surface,
    borderRadius: BorderRadius.circular(Tk.rLg),
    child: Semantics(
      button: true,
      selected: node.selected,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(Tk.rLg),
        child: Container(
          padding: const EdgeInsets.all(Tk.s3),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(Tk.rLg),
            border: Border.all(
              color: node.selected
                  ? Palette.accentStrong
                  : node.simulated
                  ? Palette.accentLine
                  : Palette.rule,
              width: node.selected ? 2 : 1,
            ),
          ),
          child: Row(
            children: [
              Icon(
                _icon,
                size: 18,
                color: node.simulated ? Palette.accentStrong : Palette.muted,
              ),
              const SizedBox(width: Tk.s2),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      node.label,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: flowText(Tk.tSm, w: FontWeight.w600, height: 1.25),
                    ),
                    Text(
                      node.kindLabel,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: flowText(Tk.tXs, color: Palette.muted),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
