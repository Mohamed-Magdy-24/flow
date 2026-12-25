part of '../settings_screens.dart';

class _NotificationPrefsView extends StatelessWidget {
  const _NotificationPrefsView();

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<NotificationPrefsCubit>();
    return BlocBuilder<NotificationPrefsCubit, ResourceState<Set<String>>>(
      builder: (context, state) {
        final muted = state is ResourceLoaded<Set<String>> ? state.data : null;
        return Scaffold(
          appBar: _backBar(t, context),
          body: muted == null
              ? Center(
                  child: state is! ResourceFailed<Set<String>>
                      ? const FlowLoading(size: 64)
                      : Text(
                          state.failure.sentence(t),
                          style: flowText(Tk.tSm, color: Palette.muted),
                        ),
                )
              : ListView(
                  padding: const EdgeInsets.fromLTRB(
                    Tk.s4,
                    Tk.s5,
                    Tk.s4,
                    Tk.s8,
                  ),
                  children: [
                    Text(
                      t('notifprefs.title'),
                      style: flowText(
                        Tk.tDisplay,
                        w: FontWeight.w600,
                        height: 1.15,
                        letter: -0.68,
                      ),
                    ),
                    const SizedBox(height: Tk.s2),
                    Text(
                      t('notifprefs.subtitle'),
                      style: flowText(
                        Tk.tSm,
                        color: Palette.muted,
                        height: 1.5,
                      ),
                    ),
                    const SizedBox(height: Tk.s4),
                    const _PushCard(),
                    const SizedBox(height: Tk.s3),
                    FlowCard(
                      padding: const EdgeInsets.symmetric(
                        horizontal: Tk.s4,
                        vertical: Tk.s2,
                      ),
                      child: Column(
                        children: [
                          for (final e in _events)
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    t('notifprefs.event.$e'),
                                    style: flowText(Tk.tSm),
                                  ),
                                ),
                                Text(
                                  muted.contains(e)
                                      ? t('notifprefs.off')
                                      : t('notifprefs.on'),
                                  style: flowText(Tk.tXs, color: Palette.muted),
                                ),
                                Switch(
                                  value: !muted.contains(e),
                                  onChanged: (on) => cubit.toggle(e, !on),
                                ),
                              ],
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
        );
      },
    );
  }
}
