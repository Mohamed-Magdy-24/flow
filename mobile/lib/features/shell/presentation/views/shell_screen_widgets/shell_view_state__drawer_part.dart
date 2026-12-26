part of '../shell_screen.dart';

extension _ShellViewStateParts4 on _ShellViewState {
  Widget _drawer(Strings t, ShellState state) {
    final counts = state.counts;
    final name = '${_me?['fullName'] ?? ''}';
    final roles = ((_me?['roles'] as List<dynamic>?) ?? const [])
        .map((r) => t('roles.$r'))
        .join(' · ');
    return Drawer(
      width: context.drawerWidth,
      backgroundColor: Palette.surface,
      shape: const RoundedRectangleBorder(),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(Tk.s4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _shellViewStateDrawerPartSection3(t),
              Expanded(
                child: ListView(
                  padding: EdgeInsets.zero,
                  children: [
                    ..._drawerDeskItems(t, counts),
                    ..._drawerAdminItems(t, counts),
                    ..._drawerSupportItems(t, counts),
                  ],
                ),
              ),
              const Divider(height: Tk.s6),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: LangPill(
                  label: t('language'),
                  onPressed: () {
                    Navigator.of(context).pop();
                    context.read<LocaleCubit>().toggle();
                  },
                ),
              ),
              const SizedBox(height: Tk.s3),
              _shellViewStateDrawerPartSection2(context, name, roles, t),
            ],
          ),
        ),
      ),
    );
  }
}
