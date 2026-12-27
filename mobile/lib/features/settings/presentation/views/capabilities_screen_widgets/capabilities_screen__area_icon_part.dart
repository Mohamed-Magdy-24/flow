// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../capabilities_screen.dart';

extension _CapabilitiesScreenParts1 on CapabilitiesScreen {
  IconData _areaIcon(String a) => switch (a) {
    'visibility' => LucideIcons.eye,
    'documents' => LucideIcons.fileText,
    'files' => LucideIcons.paperclip,
    'approvals' => LucideIcons.checkCheck,
    'tracking' => LucideIcons.route,
    'reports' => LucideIcons.chartPie,
    'archive' => LucideIcons.archive,
    'users' => LucideIcons.users,
    'security' => LucideIcons.shieldCheck,
    'communication' => LucideIcons.megaphone,
    'delegations' => LucideIcons.userCheck,
    _ => LucideIcons.slidersHorizontal,
  };

  Widget _seg(
    BuildContext context,
    Strings t,
    CapabilitiesCubit cubit,
    CapabilitiesState state,
    PayloadDto c,
  ) {
    final cur = state.values[state.scope]?['${c.value('key')}'] ?? 'default';
    Widget chip(String v, String label) {
      final on = cur == v;
      final tone = v == 'allow'
          ? Palette.success
          : v == 'deny'
          ? Palette.danger
          : Palette.text;
      return Expanded(
        child: GestureDetector(
          onTap: () => cubit.setValue('${c.value('key')}', v),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: Tk.s2),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: on ? tone : Tk.transparent,
              borderRadius: BorderRadius.circular(Tk.rMd),
            ),
            child: Text(
              label,
              style: flowText(
                Tk.tXs,
                w: FontWeight.w600,
                color: on ? Palette.inverseText : Palette.muted,
              ),
            ),
          ),
        ),
      );
    }

    return Container(
      decoration: BoxDecoration(
        color: Palette.bg,
        border: Border.all(color: Palette.border),
        borderRadius: BorderRadius.circular(Tk.rMd),
      ),
      padding: const EdgeInsets.all(2),
      child: Row(
        children: [
          chip(
            'default',
            t('capabilities.default').replaceAll(
              '{state}',
              cubit.defaultState(c)
                  ? t('capabilities.has')
                  : t('capabilities.hasNot'),
            ),
          ),
          chip('allow', t('capabilities.allow')),
          chip('deny', t('capabilities.deny')),
        ],
      ),
    );
  }

  Future<void> _save(BuildContext context, CapabilitiesCubit cubit) async {
    final t = context.read<LocaleCubit>().state;
    try {
      await cubit.save();
      gToast(context, t('settings.saved'));
      context.safePop<Object?>(true);
    } catch (e) {
      gToast(context, failureText(t, e));
    }
  }

  Future<void> _readOnly(BuildContext context, bool on) async {
    final t = context.read<LocaleCubit>().state;
    try {
      await context.read<CapabilitiesCubit>().setReadOnly(on);
      if (context.mounted) gToast(context, t('settings.saved'));
    } catch (e) {
      if (context.mounted) gToast(context, failureText(t, e));
    }
  }
}
