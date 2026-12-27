part of '../tracking_screen.dart';

extension _TrackingViewParts1 on _TrackingView {
  Widget _section(
    Strings t,
    ResourceState<List<PayloadDto>> state,
    String empty,
    Widget Function(PayloadDto) row,
  ) => switch (state) {
    ResourceLoading<List<PayloadDto>>() => const FlowCard(
      child: FlowLoadingView(size: 64),
    ),
    ResourceFailed<List<PayloadDto>>(:final failure) => FlowCard(
      child: Text(
        failure.sentence(t),
        style: flowText(Tk.tSm, color: Palette.muted),
      ),
    ),
    ResourceLoaded<List<PayloadDto>>(:final data) =>
      data.isEmpty
          ? FlowEmpty(empty)
          : Column(
              children: [
                for (final r in data)
                  Padding(
                    padding: const EdgeInsets.only(bottom: Tk.s3),
                    child: row(r),
                  ),
              ],
            ),
  };

  Widget _page(BuildContext context, TrackingState state) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<TrackingCubit>();
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => context.safePop<Object?>(),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
        children: [
          Text(
            t('tracking.title'),
            style: flowText(
              Tk.tDisplay,
              w: FontWeight.w600,
              height: 1.15,
              letter: -0.68,
            ),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('tracking.subtitle'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s5),
          if (sites.length > 1)
            Padding(
              padding: const EdgeInsets.only(bottom: Tk.s4),
              child: DropdownButton<String?>(
                isExpanded: true,
                value: state.siteId,
                hint: Text(t('factory')),
                items: [
                  DropdownMenuItem(value: null, child: Text(t('allFactories'))),
                  for (final si in sites)
                    DropdownMenuItem(
                      value: '${si.value('id')}',
                      child: Text('${si.value('code') ?? si.value('nameEn')}'),
                    ),
                ],
                onChanged: cubit.setSite,
              ),
            ),
          Text(
            t('tracking.stuckTitle'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s3),
          Text(
            t('tracking.waitingAtLeast'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s2),
          Wrap(
            spacing: Tk.s2,
            runSpacing: Tk.s2,
            children: [
              for (final h in TrackingCubit.hourChoices)
                ChoiceChip(
                  label: Text(waitedText(t, h)),
                  selected: state.hours == h,
                  onSelected: (_) => cubit.setHours(h),
                ),
            ],
          ),
          const SizedBox(height: Tk.s3),
          _section(t, state.stuck, t('tracking.noneStuck'), (r) {
            final role = '${r.value('roleCode') ?? ''}';
            return FlowCard(
              onTap: () => onOpenDoc('${r.value('id')}'),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          '${r.value('number') ?? '-'}',
                          textDirection: TextDirection.ltr,
                          style: flowText(Tk.tMd, w: FontWeight.w600),
                        ),
                      ),
                      FlowBadge(
                        waitedText(t, (r.number('hours'))?.toInt() ?? 0),
                        tone: Tone.warning,
                      ),
                    ],
                  ),
                  const SizedBox(height: Tk.s1),
                  Text(
                    '${r.value('summary') ?? ''}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                  ),
                  const SizedBox(height: Tk.s1),
                  Text(
                    '${r.value('typeCode') ?? ''} · ${r.value('siteCode') ?? ''} · ${t('tracking.stepN').replaceAll('{step}', '${r.value('step')}')}${role.isEmpty ? '' : ' · ${t('roles.$role')}'}',
                    style: flowText(Tk.tXs, color: Palette.subtle),
                  ),
                ],
              ),
            );
          }),
          const SizedBox(height: Tk.s5),
          Text(
            t('tracking.loadTitle'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s3),
          _section(
            t,
            state.workload,
            t('tracking.noneHeld'),
            (r) => FlowCard(
              onTap: !r.hasValue('oldestDocumentId')
                  ? null
                  : () => onOpenDoc('${r.value('oldestDocumentId')}'),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${r.value('name')}',
                          style: flowText(Tk.tMd, w: FontWeight.w600),
                        ),
                        const SizedBox(height: Tk.s1),
                        if (r.hasValue('oldestNumber') ||
                            r.value('oldestHours') is num)
                          Text(
                            '${t('tracking.oldest')}: ${[if (r.value('oldestNumber') case final String number) number, if (r.value('oldestHours') case final num hours) waitedText(t, hours.toInt())].join(' · ')}',
                            textDirection: TextDirection.ltr,
                            style: flowText(Tk.tXs, color: Palette.subtle),
                          ),
                      ],
                    ),
                  ),
                  FlowBadge('${r.value('count')}', tone: Tone.info),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
