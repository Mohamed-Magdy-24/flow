import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';

/// Shown only while a live refresh is failing: the page keeps the
/// last copy it read, says the server could not be reached, names
/// when that copy was read, and offers a retry. It never appears
/// over fresh data, so the page's look is otherwise unchanged.
class StaleDocumentBanner extends StatelessWidget {
  const StaleDocumentBanner({
    super.key,
    required this.t,
    required this.lastRefreshedAt,
    required this.onRetry,
  });

  final Strings t;

  /// When the copy on screen was read; null if that is unknown.
  final DateTime? lastRefreshedAt;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final refreshedAt = lastRefreshedAt;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s4),
      child: FlowCard(
        child: Row(
          children: [
            const Icon(LucideIcons.cloudOff, size: 16),
            const SizedBox(width: Tk.s2),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    t('network'),
                    style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                  ),
                  if (refreshedAt != null)
                    Text(
                      formatTimestamp(
                        refreshedAt.toIso8601String(),
                        isAr: t.isAr,
                      ),
                      textDirection: TextDirection.ltr,
                      style: flowText(Tk.tXs, color: Palette.subtle),
                    ),
                ],
              ),
            ),
            TextButton(onPressed: onRetry, child: Text(t('retry'))),
          ],
        ),
      ),
    );
  }
}
