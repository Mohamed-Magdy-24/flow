import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';

/// Why the paper did not open. Emergency access is offered only with
/// security.breakGlass; the reason is required and logged.
class DocumentFailedView extends StatelessWidget {
  const DocumentFailedView({
    super.key,
    required this.failure,
    required this.canBreakGlass,
    required this.t,
    required this.onBreakGlass,
  });

  final Failure failure;
  final bool canBreakGlass;
  final Strings t;
  final VoidCallback onBreakGlass;

  @override
  Widget build(BuildContext context) {
    final failure = this.failure;
    final forbidden = failure is RejectedFailure && failure.status == 403;
    return ListView(
      padding: const EdgeInsets.all(Tk.s4),
      children: [
        FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                failure.sentence(t),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
              if (forbidden && canBreakGlass) ...[
                const SizedBox(height: Tk.s3),
                ActionTile(
                  icon: LucideIcons.triangleAlert,
                  label: t('g.glassOpen'),
                  danger: true,
                  onTap: onBreakGlass,
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
