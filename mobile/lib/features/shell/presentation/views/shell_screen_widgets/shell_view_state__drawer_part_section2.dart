part of '../shell_screen.dart';

extension _ShellViewStateParts4Section2 on _ShellViewState {
  Widget _shellViewStateDrawerPartSection2(
    BuildContext context,
    dynamic name,
    dynamic roles,
    Strings t,
  ) {
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                (name as String),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: flowText(Tk.tSm, w: FontWeight.w600),
              ),
              if ((roles.isNotEmpty as bool))
                Text(
                  (roles as String),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
            ],
          ),
        ),
        const SizedBox(width: Tk.s2),
        RoundIconButton(
          icon: LucideIcons.logOut,
          tooltip: t('signOut'),
          onPressed: () async {
            final auth = context.read<AuthCubit>();
            final push = context.read<PushService>();
            await push.unregisterForLogout();
            await _cubit.logout();
            auth.signedOutExternally();
          },
        ),
      ],
    );
  }
}
