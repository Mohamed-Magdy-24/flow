part of '../shell_screen.dart';

extension _ShellViewStateParts2Section6 on _ShellViewState {
  PreferredSizeWidget _shellViewStatePagePartSection6(
    dynamic counts,
    String Function(String) t,
  ) {
    return FlowTopBar(
      leading: RoundIconButton(
        icon: LucideIcons.menu,
        tooltip: t('menu'),
        onPressed: () => _scaffold.currentState?.openDrawer(),
      ),
      actions: [
        if (_types.isNotEmpty &&
            _sites.isNotEmpty &&
            _me?['effective']?['documents.create'] != false)
          NewButton(tooltip: t('newBtn'), onPressed: _newDocument),
        ShellBell(
          count: counts.unread,
          tooltip: t('navNotifications'),
          onPressed: () => _open(ShellView.notifications),
        ),
      ],
    );
  }
}
