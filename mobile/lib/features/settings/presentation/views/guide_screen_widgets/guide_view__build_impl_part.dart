part of '../guide_screen.dart';

extension _GuideViewParts2 on _GuideView {
  Widget _buildImpl(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: adminBar(t, context),
      body: BlocSelector<GuideCubit, GuideState, GuideState>(selector: (state) => state, builder: (context, state) {
          if (state.loading) {
            return FlowLoadingView(size: 64);
          }
          if (state.failure != null) {
            return Padding(
              padding: const EdgeInsets.all(Tk.s4),
              child: FlowFailed(
                message: state.failure!.sentence(t),
                onRetry: () => context.read<GuideCubit>().load(),
                retryLabel: t('retry'),
              ),
            );
          }
          final me = state.me!;
          final entries = guideEntriesFor(me, t);
          final tutorial = tutorialFor(me, t);
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              adminPageTitle(t, t('guide.title'), t('guide.subtitle')),
              const SizedBox(height: Tk.s3),
              Wrap(
                spacing: Tk.s2,
                runSpacing: Tk.s2,
                children: [
                  for (final role in rolesOf(me))
                    FlowBadge(t('roles.$role'), tone: Tone.info),
                ],
              ),
              if (state.newGrants.isNotEmpty) ...[
                const SizedBox(height: Tk.s4),
                _newGrantsCard(t, state.newGrants),
              ],
              const SizedBox(height: Tk.s4),
              _tutorialCard(context, t, me, state, tutorial),
              const SizedBox(height: Tk.s5),
              for (var i = 0; i < entries.length; i++) ...[
                if (i == 0 ||
                    t(entries[i].titleKey).substring(0, 1) !=
                        t(entries[i - 1].titleKey).substring(0, 1))
                  Padding(
                    padding: const EdgeInsets.only(bottom: Tk.s2),
                    child: Text(
                      t(entries[i].titleKey).substring(0, 1),
                      style: flowText(
                        Tk.tSm,
                        w: FontWeight.w700,
                        color: Palette.subtle,
                      ),
                    ),
                  ),
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: FlowCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          t(entries[i].titleKey),
                          style: flowText(Tk.tMd, w: FontWeight.w600),
                        ),
                        const SizedBox(height: Tk.s1),
                        Text(
                          t(entries[i].bodyKey),
                          style: flowText(
                            Tk.tSm,
                            color: Palette.muted,
                            height: 1.5,
                          ),
                        ),
                        if (entries[i].target != null) ...[
                          const SizedBox(height: Tk.s3),
                          Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: OutlinedButton.icon(
                              onPressed: () =>
                                  _open(context, entries[i].target, me),
                              icon: const Icon(
                                LucideIcons.arrowUpRight,
                                size: 16,
                              ),
                              label: Text(t('guide.open')),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ],
              const SizedBox(height: Tk.s2),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: TextButton.icon(
                  onPressed: () =>
                      Navigator.of(context)
                          .push(flowRoute<Object?>((_) => OnboardingTourScreen(me: me))),
                  icon: const Icon(LucideIcons.rotateCcw, size: 16),
                  label: Text(t('guide.replayTour')),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
