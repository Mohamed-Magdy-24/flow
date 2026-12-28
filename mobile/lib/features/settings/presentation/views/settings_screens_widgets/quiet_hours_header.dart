import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';

/// Title, hint and the on/off switch of the quiet-hours card.
class QuietHoursHeader extends StatelessWidget {
  const QuietHoursHeader({
    super.key,
    required this.strings,
    required this.enabled,
    required this.busy,
    required this.onToggle,
  });

  final Strings strings;
  final bool enabled;
  final bool busy;
  final ValueChanged<bool> onToggle;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              strings('notifprefs.quiet.title'),
              style: flowText(Tk.tSm, w: FontWeight.w600),
            ),
            Text(
              strings('notifprefs.quiet.hint'),
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
          ],
        ),
      ),
      Switch(value: enabled, onChanged: busy ? null : onToggle),
    ],
  );
}

/// The from/to time pickers of the quiet-hours window.
class QuietHoursWindowRow extends StatelessWidget {
  const QuietHoursWindowRow({
    super.key,
    required this.strings,
    required this.quiet,
    required this.busy,
    required this.onPick,
  });

  final Strings strings;
  final QuietHoursDto quiet;
  final bool busy;
  final ValueChanged<bool> onPick;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      TextButton(
        onPressed: busy ? null : () => onPick(true),
        child: Text(
          '${strings('notifprefs.quiet.from')} ${quiet.timeLabel(quiet.startMinute ?? 1320)}',
        ),
      ),
      TextButton(
        onPressed: busy ? null : () => onPick(false),
        child: Text(
          '${strings('notifprefs.quiet.to')} ${quiet.timeLabel(quiet.endMinute ?? 420)}',
        ),
      ),
    ],
  );
}
