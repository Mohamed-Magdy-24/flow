import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_sessions.dart';
import 'package:flow_mobile/features/productivity/biometric_lock_widgets.dart';

/// Password change and the signed-in devices, with ending one or every
/// other session.
class AccountSecurityCard extends StatelessWidget {
  const AccountSecurityCard({
    super.key,
    required this.strings,
    required this.draft,
    required this.changing,
    required this.sessions,
    required this.onCurrentChanged,
    required this.onNextChanged,
    required this.onConfirmChanged,
    required this.onChangePassword,
    required this.onEndSession,
    this.singleSession = false,
    this.onSingleSession,
  });

  final Strings strings;
  final PasswordDraftDto draft;
  final bool changing;
  final List<AccountSessionDto> sessions;
  final ValueChanged<String> onCurrentChanged;
  final ValueChanged<String> onNextChanged;
  final ValueChanged<String> onConfirmChanged;
  final VoidCallback onChangePassword;
  final ValueChanged<String?> onEndSession;
  final bool singleSession;
  final ValueChanged<bool>? onSingleSession;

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
          AccountPasswordFields(
            strings: strings,
            draft: draft,
            onCurrentChanged: onCurrentChanged,
            onNextChanged: onNextChanged,
            onConfirmChanged: onConfirmChanged,
          ),
          const SizedBox(height: Tk.s4),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: FilledButton(
              onPressed: draft.canChange && !changing ? onChangePassword : null,
              child: Text(strings('account.changePassword')),
            ),
          ),
          BiometricLockTile(strings: strings),
          AccountSessions(
            strings: strings,
            sessions: sessions,
            onEndSession: onEndSession,
            singleSession: singleSession,
            onSingleSession: onSingleSession,
          ),
        ],
      ),
    );
  }
}

/// The three password boxes and the mismatch line under them.
class AccountPasswordFields extends StatelessWidget {
  const AccountPasswordFields({
    super.key,
    required this.strings,
    required this.draft,
    required this.onCurrentChanged,
    required this.onNextChanged,
    required this.onConfirmChanged,
  });

  final Strings strings;
  final PasswordDraftDto draft;
  final ValueChanged<String> onCurrentChanged;
  final ValueChanged<String> onNextChanged;
  final ValueChanged<String> onConfirmChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      FlowField(
        label: strings('account.currentPassword'),
        required: true,
        initialValue: draft.current,
        obscure: true,
        showLabel: strings('showPassword'),
        hideLabel: strings('hidePassword'),
        onChanged: onCurrentChanged,
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('account.newPassword'),
        required: true,
        initialValue: draft.next,
        obscure: true,
        showLabel: strings('showPassword'),
        hideLabel: strings('hidePassword'),
        hint: strings('account.passwordHint'),
        onChanged: onNextChanged,
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('account.confirmPassword'),
        required: true,
        initialValue: draft.confirm,
        obscure: true,
        showLabel: strings('showPassword'),
        hideLabel: strings('hidePassword'),
        onChanged: onConfirmChanged,
      ),
      if (draft.mismatch)
        Padding(
          padding: const EdgeInsets.only(top: Tk.s2),
          child: Text(
            strings('account.passwordMismatch'),
            style: flowText(Tk.tXs, color: Palette.danger),
          ),
        ),
    ],
  );
}
