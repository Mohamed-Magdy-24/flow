import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_sessions.dart';

/// Password change and the signed-in devices, with ending one or every
/// other session.
class AccountSecurityCard extends StatelessWidget {
  const AccountSecurityCard({
    super.key,
    required this.strings,
    required this.current,
    required this.next,
    required this.confirm,
    required this.draft,
    required this.changing,
    required this.sessions,
    required this.onChanged,
    required this.onChangePassword,
    required this.onEndSession,
  });

  final Strings strings;
  final TextEditingController current;
  final TextEditingController next;
  final TextEditingController confirm;
  final PasswordDraftDto draft;
  final bool changing;
  final List<AccountSessionDto> sessions;
  final VoidCallback onChanged;
  final VoidCallback onChangePassword;
  final ValueChanged<String?> onEndSession;

  @override
  Widget build(BuildContext context) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            strings('account.security'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s1),
          Text(
            strings('account.securityHint'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: strings('account.currentPassword'),
            controller: current,
            obscure: true,
            showLabel: strings('showPassword'),
            hideLabel: strings('hidePassword'),
            onChanged: (_) => onChanged(),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: strings('account.newPassword'),
            controller: next,
            obscure: true,
            showLabel: strings('showPassword'),
            hideLabel: strings('hidePassword'),
            hint: strings('account.passwordHint'),
            onChanged: (_) => onChanged(),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: strings('account.confirmPassword'),
            controller: confirm,
            obscure: true,
            showLabel: strings('showPassword'),
            hideLabel: strings('hidePassword'),
            onChanged: (_) => onChanged(),
          ),
          if (draft.mismatch)
            Padding(
              padding: const EdgeInsets.only(top: Tk.s2),
              child: Text(
                strings('account.passwordMismatch'),
                style: flowText(Tk.tXs, color: Palette.danger),
              ),
            ),
          const SizedBox(height: Tk.s4),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: FilledButton(
              onPressed: draft.canChange && !changing ? onChangePassword : null,
              child: Text(strings('account.changePassword')),
            ),
          ),
          AccountSessions(
            strings: strings,
            sessions: sessions,
            onEndSession: onEndSession,
          ),
        ],
      ),
    );
  }
}
