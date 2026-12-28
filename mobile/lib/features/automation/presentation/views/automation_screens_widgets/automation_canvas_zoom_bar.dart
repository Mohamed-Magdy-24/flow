import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Zoom in, zoom out, fit and full screen — the web board's corner.
class AutomationCanvasZoomBar extends StatelessWidget {
  const AutomationCanvasZoomBar({
    super.key,
    required this.strings,
    required this.expanded,
    required this.onZoomIn,
    required this.onZoomOut,
    required this.onFit,
    required this.onToggleExpanded,
  });

  final Strings strings;
  final bool expanded;
  final VoidCallback onZoomIn;
  final VoidCallback onZoomOut;
  final VoidCallback onFit;
  final VoidCallback onToggleExpanded;

  @override
  Widget build(BuildContext context) => Material(
    color: Palette.surface,
    borderRadius: BorderRadius.circular(Tk.rMd),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          tooltip: strings('canvasZoomOut'),
          icon: const Icon(LucideIcons.minus, size: 16),
          onPressed: onZoomOut,
        ),
        IconButton(
          tooltip: strings('canvasZoomIn'),
          icon: const Icon(LucideIcons.plus, size: 16),
          onPressed: onZoomIn,
        ),
        TextButton(onPressed: onFit, child: Text(strings('canvasFit'))),
        IconButton(
          tooltip: strings(
            expanded ? 'canvasExitFullscreen' : 'canvasFullscreen',
          ),
          icon: Icon(
            expanded ? LucideIcons.minimize2 : LucideIcons.maximize2,
            size: 16,
          ),
          onPressed: onToggleExpanded,
        ),
      ],
    ),
  );
}
