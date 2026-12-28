import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_field_label.dart';

/// The signed-in devices and ending one or every other session.
class AccountSessions extends StatelessWidget {
  const AccountSessions({
    super.key,
    required this.strings,
    required this.sessions,
    required this.onEndSession,
    this.singleSession = false,
    this.onSingleSession,
  });

  final Strings strings;
  final List<AccountSessionDto> sessions;
  final ValueChanged<String?> onEndSession;
  final bool singleSession;
  final ValueChanged<bool>? onSingleSession;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AccountFieldLabel(strings('account.sessions')),
        Text(
          strings('account.sessionsHint'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s2),
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    strings('account.singleSession'),
                    style: flowText(Tk.tSm, w: FontWeight.w500),
                  ),
                  Text(
                    strings('account.singleSessionHint'),
                    style: flowText(Tk.tXs, color: Palette.muted),
                  ),
                ],
              ),
            ),
            Switch(value: singleSession, onChanged: onSingleSession),
          ],
        ),
        for (final session in sessions)
          AccountSessionRow(
            strings: strings,
            session: session,
            onEnd: () => onEndSession(session.id),
          ),
        if (sessions.where((session) => !session.current).isEmpty)
          Padding(
            padding: const EdgeInsets.only(top: Tk.s2),
            child: Text(
              strings('account.noOtherSessions'),
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
          )
        else
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: TextButton(
              onPressed: () => onEndSession(null),
              child: Text(strings('account.endOthers')),
            ),
          ),
      ],
    );
  }
}

class AccountSessionRow extends StatelessWidget {
  const AccountSessionRow({
    super.key,
    required this.strings,
    required this.session,
    required this.onEnd,
  });

  final Strings strings;
  final AccountSessionDto session;
  final VoidCallback onEnd;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s2),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  session.titleLabel(strings),
                  style: flowText(Tk.tSm, w: FontWeight.w500),
                ),
                Text(
                  '${strings('account.startedAt')}: ${session.startedLabelFor(strings)}',
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
                Text(
                  '${strings('account.lastActive')}: ${session.lastActiveLabelFor(strings)}',
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
              ],
            ),
          ),
          if (!session.current)
            TextButton(
              onPressed: onEnd,
              child: Text(strings('account.endSession')),
            ),
        ],
      ),
    );
  }
}
