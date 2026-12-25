// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../users_screen.dart';

extension _UsersScreenParts1 on UsersScreen {
  Future<void> _account(
    BuildContext context,
    Map<String, dynamic> u,
    String kind,
  ) async {
    final t = context.read<LocaleCubit>().state;
    final name = Strings.iso('${u['fullName']}');
    final icon = switch (kind) {
      'suspend' => LucideIcons.userX,
      'reactivate' => LucideIcons.userCheck,
      'reset' => LucideIcons.keyRound,
      _ => LucideIcons.logOut,
    };
    final users = context.read<UsersCubit>();
    if (!await confirmDialog(
      context,
      t,
      icon: icon,
      title: t('g.confirm.$kind').replaceAll('{name}', name),
      body: t('g.confirmBody.$kind'),
      danger: kind != 'reactivate',
    )) {
      return;
    }
    try {
      String? temp;
      if (kind == 'suspend' || kind == 'reactivate') {
        await users.setUserStatus('${u['id']}', active: kind != 'suspend');
      } else if (kind == 'reset') {
        temp = await users.resetPassword('${u['id']}');
      } else {
        await users.endUserSessions('${u['id']}');
      }
      users.reload();
      if (temp != null) {
        await showDialog<void>(
          context: context,
          builder: (c) => AlertDialog(
            title: Row(
              children: [
                const Icon(LucideIcons.keyRound, size: 18),
                const SizedBox(width: Tk.s2),
                Expanded(
                  child: Text(
                    t('g.tempPasswordTitle'),
                    style: flowText(Tk.tLg, w: FontWeight.w600),
                  ),
                ),
              ],
            ),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    t('g.tempPasswordNote'),
                    style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                  ),
                  const SizedBox(height: Tk.s3),
                  SelectableText(
                    temp!,
                    textDirection: TextDirection.ltr,
                    style: flowText(Tk.tLg, w: FontWeight.w600),
                  ),
                ],
              ),
            ),
            actions: [
              FilledButton(
                onPressed: () => Navigator.pop(c),
                child: Text(t('g.done')),
              ),
            ],
          ),
        );
      } else {
        gToast(context, t('settings.saved'));
      }
    } catch (e) {
      if (context.mounted) gToast(context, failureText(t, e));
    }
  }

  Future<void> _open(BuildContext context, Widget sheet) async {
    final users = context.read<UsersCubit>();
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => sheet,
    );
    if (ok == true) users.reload();
  }
}
