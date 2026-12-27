import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/users_screen_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/temp_password_dialog.dart';

/// Runs one account action end to end: confirm, call, reload, then report —
/// a temporary password in its dialog, anything else as a toast.
Future<void> runUserAccountAction(
  BuildContext context, {
  required Strings strings,
  required UsersCubit cubit,
  required SettingsUserDto user,
  required UserAccountAction action,
}) async {
  final name = Strings.iso(user.fullName);
  if (!await confirmDialog(
    context,
    strings,
    icon: action.icon,
    title: strings(action.confirmTitleKey).replaceAll('{name}', name),
    body: strings(action.confirmBodyKey),
    danger: action.danger,
  )) {
    return;
  }
  if (!context.mounted) return;
  try {
    String? temp;
    switch (action) {
      case UserAccountAction.suspend:
        await cubit.setUserStatus(user.id, active: false);
      case UserAccountAction.reactivate:
        await cubit.setUserStatus(user.id, active: true);
      case UserAccountAction.resetPassword:
        temp = await cubit.resetPassword(user.id);
      case UserAccountAction.endSessions:
        await cubit.endUserSessions(user.id);
    }
    cubit.reload();
    if (!context.mounted) return;
    if (temp != null) {
      await showDialog<void>(
        context: context,
        builder: (dialogContext) =>
            TempPasswordDialog(strings: strings, password: temp!),
      );
    } else {
      gToast(context, strings('settings.saved'));
    }
  } catch (e) {
    if (context.mounted) gToast(context, failureText(strings, e));
  }
}

/// Opens an admin sheet and reloads the users list when it saved.
Future<void> openUserSheet(
  BuildContext context, {
  required UsersCubit cubit,
  required Widget sheet,
}) async {
  final ok = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Palette.surface,
    builder: (_) => sheet,
  );
  if (ok == true) cubit.reload();
}
