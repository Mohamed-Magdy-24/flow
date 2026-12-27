part of '../users_screen.dart';

extension _UsersScreenParts2Section1 on UsersScreen {
  Widget _usersScreenBuildImplPartSection1(
    BuildContext context,
    Strings t,
    dynamic u,
    dynamic users,
  ) {
    return Wrap(
      spacing: Tk.s2,
      runSpacing: Tk.s1,
      children: [
        if (eff['users.suspend'] == true)
          OutlinedButton.icon(
            onPressed: () => _account(
              context,
              (u as PayloadDto),
              u.value('status') == 'disabled' ? 'reactivate' : 'suspend',
            ),
            icon: Icon(
              u.value('status') == 'disabled'
                  ? LucideIcons.userCheck
                  : LucideIcons.userX,
              size: 14,
            ),
            label: Text(
              u.value('status') == 'disabled' ? t('g.reactivate') : t('g.suspend'),
            ),
          ),
        if (eff['users.resetPassword'] == true)
          OutlinedButton.icon(
            onPressed: () => _account(context, (u as PayloadDto), 'reset'),
            icon: const Icon(LucideIcons.keyRound, size: 14),
            label: Text(t('g.resetPassword')),
          ),
        if (eff['security.sessions'] == true)
          OutlinedButton.icon(
            onPressed: () => _account(context, (u as PayloadDto), 'sessions'),
            icon: const Icon(LucideIcons.logOut, size: 14),
            label: Text(t('g.endSessions')),
          ),
      ],
    );
  }
}
