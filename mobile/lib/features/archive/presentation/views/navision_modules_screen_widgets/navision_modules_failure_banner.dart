import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Shown only while a Navision read is failing: the records already
/// on screen stay, the failure says why in the reader's language,
/// and retry re-reads. It never appears over fresh data, so the
/// page's look is otherwise unchanged.
class NavisionModulesFailureBanner extends StatelessWidget {
  const NavisionModulesFailureBanner({
    super.key,
    required this.strings,
    required this.failure,
    required this.onRetry,
  });

  final Strings strings;
  final Failure failure;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s3),
    child: FlowCard(
      child: Row(
        children: [
          const Icon(LucideIcons.cloudOff, size: 16),
          const SizedBox(width: Tk.s2),
          Expanded(
            child: Text(
              failure.sentence(strings),
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
          ),
          TextButton(onPressed: onRetry, child: Text(strings('retry'))),
        ],
      ),
    ),
  );
}
