import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';

/// Sending the paper back, when the server allows it.
class DocumentReturnCard extends StatelessWidget {
  const DocumentReturnCard({
    super.key,
    required this.t,
    required this.onReturn,
  });

  final Strings t;
  final VoidCallback onReturn;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      children: [
        ActionTile(
          icon: LucideIcons.undo2,
          label: t('actionsReturn'),
          onTap: onReturn,
        ),
      ],
    ),
  );
}
