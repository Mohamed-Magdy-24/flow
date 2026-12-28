import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The snooze choices under quiet hours (#23): an hour, until tomorrow
/// morning, or off again while a snooze is running.
class QuietHoursSnoozeRow extends StatelessWidget {
  const QuietHoursSnoozeRow({
    super.key,
    required this.strings,
    required this.snoozed,
    required this.busy,
    required this.onSnooze,
  });

  final Strings strings;
  final bool snoozed;
  final bool busy;
  final ValueChanged<DateTime?> onSnooze;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings('notifprefs.quiet.snooze'),
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
        Wrap(
          spacing: Tk.s2,
          children: [
            if (snoozed)
              TextButton(
                onPressed: busy ? null : () => onSnooze(null),
                child: Text(strings('notifprefs.quiet.snoozeOff')),
              )
            else ...[
              TextButton(
                onPressed: busy
                    ? null
                    : () => onSnooze(
                        DateTime.now().add(const Duration(hours: 1)),
                      ),
                child: Text(strings('notifprefs.quiet.snooze1h')),
              ),
              TextButton(
                onPressed: busy
                    ? null
                    : () {
                        final tomorrow = DateTime.now().add(
                          const Duration(days: 1),
                        );
                        onSnooze(
                          DateTime(
                            tomorrow.year,
                            tomorrow.month,
                            tomorrow.day,
                            7,
                          ),
                        );
                      },
                child: Text(strings('notifprefs.quiet.snoozeTomorrow')),
              ),
            ],
          ],
        ),
      ],
    );
  }
}
