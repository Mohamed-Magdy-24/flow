import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// Zoom out, zoom in, fit, and expand when the board may expand.
class CycleBoardToolbar extends StatelessWidget {
  const CycleBoardToolbar({
    super.key,
    required this.t,
    required this.expandable,
    required this.onZoomOut,
    required this.onZoomIn,
    required this.onFit,
    required this.onExpand,
  });

  final Strings t;
  final bool expandable;
  final VoidCallback onZoomOut;
  final VoidCallback onZoomIn;
  final VoidCallback onFit;
  final VoidCallback onExpand;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisAlignment: MainAxisAlignment.end,
    children: [
      IconButton(
        tooltip: t('canvas.zoomOut'),
        icon: const Icon(LucideIcons.minus, size: 16),
        onPressed: onZoomOut,
      ),
      IconButton(
        tooltip: t('canvas.zoomIn'),
        icon: const Icon(LucideIcons.plus, size: 16),
        onPressed: onZoomIn,
      ),
      IconButton(
        tooltip: t('canvas.fit'),
        icon: const Icon(LucideIcons.scan, size: 16),
        onPressed: onFit,
      ),
      if (expandable)
        IconButton(
          tooltip: t('canvas.fullscreen'),
          icon: const Icon(LucideIcons.maximize2, size: 16),
          onPressed: onExpand,
        ),
    ],
  );
}
