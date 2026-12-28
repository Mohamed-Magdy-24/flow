import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_editor_dto.dart';

/// Why the saved drawing cannot run yet — the web canvas's refusals
/// card, each issue naming its card.
class AutomationCanvasIssues extends StatelessWidget {
  const AutomationCanvasIssues({
    super.key,
    required this.strings,
    required this.lines,
  });

  final Strings strings;
  final List<String> lines;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings('automationCanvasRefusals'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        for (final line in lines) ...[
          const SizedBox(height: Tk.s2),
          Text(line, style: flowText(Tk.tSm, height: 1.45)),
        ],
      ],
    ),
  );
}

/// Every wire as a row with its delete, since a wire on a phone board is
/// too thin to tap honestly — the web's click-a-wire, made reachable.
class AutomationCanvasLinks extends StatelessWidget {
  const AutomationCanvasLinks({
    super.key,
    required this.strings,
    required this.edges,
    required this.onDelete,
  });

  final Strings strings;
  final List<AutomationEdgeRowDto> edges;
  final ValueChanged<int> onDelete;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings('canvasLinks'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        for (final edge in edges)
          Row(
            children: [
              Expanded(
                child: Text(edge.label, style: flowText(Tk.tSm, height: 1.4)),
              ),
              IconButton(
                tooltip: strings('canvasDeleteEdge'),
                icon: const Icon(LucideIcons.trash2, size: 16),
                onPressed: () => onDelete(edge.index),
              ),
            ],
          ),
      ],
    ),
  );
}
