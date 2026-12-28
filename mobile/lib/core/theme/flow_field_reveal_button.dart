import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

/// The show/hide eye on a password [FlowField].
class FlowFieldRevealButton extends StatelessWidget {
  const FlowFieldRevealButton({
    super.key,
    required this.visible,
    required this.showLabel,
    required this.hideLabel,
    required this.onToggle,
  });

  final bool visible;
  final String? showLabel;
  final String? hideLabel;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: visible ? hideLabel : showLabel,
        icon: Icon(
          visible ? Icons.visibility_off : Icons.visibility,
          size: 18,
          color: Palette.muted,
        ),
        onPressed: onToggle,
      );
}
