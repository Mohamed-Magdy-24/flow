import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/admin_hub_dto.dart';
import 'package:flow_mobile/features/shell/presentation/widgets/shell_widgets_widgets/count_badge.dart';

/// One admin-hub row: the screen's icon, its name, what it is for,
/// and its count when it carries one.
class AdminHubLinkRow extends StatelessWidget {
  const AdminHubLinkRow({
    super.key,
    required this.strings,
    required this.link,
    required this.onTap,
  });

  final Strings strings;
  final AdminHubLinkDto link;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(Tk.rMd),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: Tk.s3),
        child: Row(
          children: [
            Icon(link.icon, size: 18, color: Palette.muted),
            const SizedBox(width: Tk.s3),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    strings(link.titleKey),
                    style: flowText(Tk.tSm, w: FontWeight.w600),
                  ),
                  const SizedBox(height: Tk.s1),
                  Text(
                    strings(link.descriptionKey),
                    style: flowText(Tk.tXs, color: Palette.muted, height: 1.4),
                  ),
                ],
              ),
            ),
            if (link.hasBadge) ...[
              const SizedBox(width: Tk.s3),
              CountBadge(link.badge),
            ],
            const SizedBox(width: Tk.s2),
            Icon(
              strings.isAr ? LucideIcons.chevronLeft : LucideIcons.chevronRight,
              size: 16,
              color: Palette.subtle,
            ),
          ],
        ),
      ),
    ),
  );
}
