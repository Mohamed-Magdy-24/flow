part of '../settings_screens.dart';

extension _DelegationsViewParts2 on _DelegationsView {
  Widget _buildImpl(BuildContext context) {
    final now = DateTime.now();
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<DelegationsCubit>();
    return Scaffold(
      appBar: _backBar(t, context),
      body: BlocSelector<DelegationsCubit, ResourceState<List<PayloadDto>>, ResourceState<List<PayloadDto>>>(selector: (state) => state, 
        builder: (context, state) {
          final items = state is ResourceLoaded<List<PayloadDto>>
              ? state.data
              : const <PayloadDto>[];
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              Text(
                t('delegation.title'),
                style: flowText(
                  Tk.tDisplay,
                  w: FontWeight.w600,
                  height: 1.15,
                  letter: -0.68,
                ),
              ),
              const SizedBox(height: Tk.s2),
              Text(
                t('delegation.subtitle'),
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
              const SizedBox(height: Tk.s4),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: screen.canManage
                    ? FilledButton(
                        onPressed: () => _create(context),
                        child: Text(t('delegation.new')),
                      )
                    : FilledButton.icon(
                        onPressed: () => delegationRequest(context),
                        icon: const Icon(LucideIcons.userCheck, size: 16),
                        label: Text(t('g.requestDelegation')),
                      ),
              ),
              const SizedBox(height: Tk.s4),
              if (state is ResourceLoading<List<PayloadDto>>)
                FlowLoadingView(size: 64, inCard: true)
              else if (state is ResourceFailed<List<PayloadDto>>)
                FlowFailed(
                  message: state.failure.sentence(t),
                  onRetry: () => context.read<DelegationsCubit>().reload(),
                  retryLabel: t('retry'),
                ),
              for (final d in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: FlowCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            // Two names with an arrow between them, and both names are usually Latin even on an
                            // Arabic screen. Laid out left to right, an Arabic reader takes the rightmost name
                            // first and reads the delegation backwards. The row follows the reader's direction,
                            // and each name is its own run so a Latin name keeps its own order inside it.
                            Expanded(
                              child: Row(
                                textDirection: t.isAr
                                    ? TextDirection.rtl
                                    : TextDirection.ltr,
                                children: [
                                  Flexible(
                                    child: Text(
                                      '${d.value('delegatorName')}',
                                      textDirection: t.isAr
                                          ? TextDirection.rtl
                                          : TextDirection.ltr,
                                      style: flowText(
                                        Tk.tMd,
                                        w: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                  Text(
                                    t.isAr ? ' ← ' : ' → ',
                                    style: flowText(
                                      Tk.tMd,
                                      color: Palette.muted,
                                    ),
                                  ),
                                  Flexible(
                                    child: Text(
                                      '${d.value('delegateName')}',
                                      textDirection: t.isAr
                                          ? TextDirection.rtl
                                          : TextDirection.ltr,
                                      style: flowText(
                                        Tk.tMd,
                                        w: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Builder(
                              builder: (_) {
                                final s = DateTime.tryParse('${d.value('startsAt')}'),
                                    e = DateTime.tryParse('${d.value('endsAt')}');
                                final active =
                                    s != null &&
                                    e != null &&
                                    !s.isAfter(now) &&
                                    now.isBefore(e);
                                return FlowBadge(
                                  active
                                      ? t('active')
                                      : t('delegation.inactive'),
                                  tone: active ? Tone.success : Tone.neutral,
                                );
                              },
                            ),
                          ],
                        ),
                        const SizedBox(height: Tk.s1),
                        // Two dates in one string, with an arrow between them, is a bidi trap: the arrow is a
                        // neutral between two number runs, so it resolves to right-to-left and the whole line
                        // reverses - the end date lands where the start date belongs. Each date is its own
                        // left-to-right run inside a left-to-right row, which is how the web isolates them, so
                        // the start stays on the left and the arrow points at the end.
                        // The pair follows the reader's direction, which is what the web does: in Arabic the
                        // start date is the rightmost thing in the cell, so an Arabic reader meets it first and
                        // the end date last. Each date keeps its own language's direction too, so its own parts
                        // stay in order - day, then the clock, then ص or م.
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          textDirection: t.isAr
                              ? TextDirection.rtl
                              : TextDirection.ltr,
                          children: [
                            Text(
                              _when(context, '${d.value('startsAt')}'),
                              textDirection: t.isAr
                                  ? TextDirection.rtl
                                  : TextDirection.ltr,
                              style: flowText(Tk.tXs, color: Palette.muted),
                            ),
                            // A directional glyph points the way the reader travels, so it mirrors in Arabic.
                            Text(
                              t.isAr ? ' ← ' : ' → ',
                              style: flowText(Tk.tXs, color: Palette.muted),
                            ),
                            Text(
                              _when(context, '${d.value('endsAt')}'),
                              textDirection: t.isAr
                                  ? TextDirection.rtl
                                  : TextDirection.ltr,
                              style: flowText(Tk.tXs, color: Palette.muted),
                            ),
                          ],
                        ),
                        Align(
                          alignment: AlignmentDirectional.centerEnd,
                          child: TextButton(
                            onPressed: () => cubit.delete('${d.value('id')}'),
                            child: Text(t('delete')),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}
