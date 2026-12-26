part of '../shell_screen.dart';

extension _ShellViewStateDrawerSupport on _ShellViewState {
  List<Widget> _drawerSupportItems(Strings t, ShellCounts counts) {
    Widget item(
      IconData icon,
      String label, {
      int? badge,
      required bool active,
      required VoidCallback onTap,
    }) => Padding(
      padding: const EdgeInsets.only(bottom: Tk.s1),
      child: _shellViewStateDrawerPartSection1(
        active,
        badge,
        context,
        icon,
        label,
        onTap,
      ),
    );
    Widget group(String label) => Padding(
      padding: const EdgeInsets.fromLTRB(Tk.s3, Tk.s4, Tk.s3, Tk.s2),
      child: Text(
        label,
        style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.subtle),
      ),
    );
    return [
      group(t('navSupport')),
      if (_me?['effective']?['communication.dm'] != false)
        item(
          LucideIcons.mail,
          t('inboxTitle'),
          badge: counts.messages,
          active: _current == ShellView.messages,
          onTap: () => _open(ShellView.messages),
        ),
      item(
        LucideIcons.bell,
        t('navNotifications'),
        badge: counts.unread,
        active: _current == ShellView.notifications,
        onTap: () => _open(ShellView.notifications),
      ),
      group(t('navSettings')),
      item(
        LucideIcons.bookOpen,
        t('navGuide'),
        badge: _guideBadge,
        active: false,
        onTap: () =>
            Navigator.of(context).push(flowRoute((_) => const GuideScreen())).then(
                  (_) {
                    _guideCheckedFor = null;
                  },
                ),
      ),
      item(
        LucideIcons.userCog,
        t('navAccount'),
        active: false,
        onTap: () =>
            Navigator.of(context).push(flowRoute((_) => const AccountScreen())),
      ),
      item(
        LucideIcons.bellRing,
        t('navNotifPrefs'),
        active: false,
        onTap: () => Navigator.of(context)
            .push(flowRoute((_) => const NotificationPrefsScreen())),
      ),
    ];
  }
}
