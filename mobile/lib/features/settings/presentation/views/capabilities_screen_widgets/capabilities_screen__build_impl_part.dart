part of '../capabilities_screen.dart';

extension _CapabilitiesScreenParts2 on CapabilitiesScreen {
  Widget _buildImpl(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => CapabilitiesCubit(
        context.read<AdminRepository>(),
        context.read<ProfileRepository>(),
        userId: '${user.value('id')}',
        roleCodes: (user.value('roleCodes') as List?) ?? const [],
      ),
      child: BlocSelector<CapabilitiesCubit, CapabilitiesState, CapabilitiesState>(selector: (state) => state, builder: (context, state) {
          final cubit = context.read<CapabilitiesCubit>();
          final areas = <String, List<PayloadDto>>{};
          for (final c in state.caps) {
            if (c.value('key') == CapabilitiesCubit.specific) continue;
            areas.putIfAbsent('${c.value('area')}', () => []).add(c);
          }
          return Scaffold(
            appBar: adminBar(t, context),
            body: state.loading
                ? Center(
                    child: state.error == null
                        ? const FlowLoading(size: 64)
                        : Text(
                            failureText(t, state.error!),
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
                        t('capabilities.title')
                            .replaceAll('{name}', '${user.value('fullName')}'),
                        style: flowText(
                          Tk.tXl,
                          w: FontWeight.w600,
                          height: 1.2,
                        ),
                      ),
                      const SizedBox(height: Tk.s2),
                      Text(
                        t('capabilities.note'),
                        style: flowText(
                          Tk.tSm,
                          color: Palette.muted,
                          height: 1.5,
                        ),
                      ),
                      const SizedBox(height: Tk.s4),
                      _capabilitiesScreenBuildImplPartSection1(cubit, state, t),
                      for (final area in areas.entries) ...[
                        Padding(
                          padding: const EdgeInsets.only(
                            top: Tk.s5,
                            bottom: Tk.s2,
                          ),
                          child: Row(
                            children: [
                              Icon(
                                _areaIcon(area.key),
                                size: 16,
                                color: Palette.muted,
                              ),
                              const SizedBox(width: Tk.s2),
                              Expanded(
                                child: Text(
                                  t('capabilities.area.${area.key}'),
                                  style: flowText(
                                    Tk.tSm,
                                    w: FontWeight.w600,
                                    color: Palette.muted,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        for (final c in area.value)
                          Padding(
                            padding: const EdgeInsets.only(bottom: Tk.s2),
                            child: FlowCard(
                              padding: const EdgeInsets.all(Tk.s4),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    t('capabilities.name.${c.value('key')}'),
                                    style: flowText(Tk.tSm, w: FontWeight.w600),
                                  ),
                                  const SizedBox(height: Tk.s3),
                                  _seg(context, t, cubit, state, c),
                                ],
                              ),
                            ),
                          ),
                        if (area.key == 'visibility' &&
                            state.deptList.isNotEmpty)
                          FlowCard(
                            padding: const EdgeInsets.all(Tk.s4),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    const Icon(LucideIcons.building2, size: 16),
                                    const SizedBox(width: Tk.s2),
                                    Expanded(
                                      child: Text(
                                        t('capabilities.departments'),
                                        style: flowText(
                                          Tk.tSm,
                                          w: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: Tk.s3),
                                Wrap(
                                  spacing: Tk.s2,
                                  runSpacing: Tk.s2,
                                  children: [
                                    for (final d in state.deptList)
                                      FilterChip(
                                        label: Text(
                                          '${t.isAr ? d.value('nameAr') : d.value('nameEn')}',
                                        ),
                                        selected: state.depts.contains(
                                          '${d.value('id')}',
                                        ),
                                        onSelected: (v) =>
                                            cubit.setDept('${d.value('id')}', v),
                                      ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                      ],
                      const SizedBox(height: Tk.s5),
                      _capabilitiesScreenBuildImplPartSection2(context, t),
                      const SizedBox(height: Tk.s4),
                      FilledButton(
                        onPressed: state.saving
                            ? null
                            : () => _save(context, cubit),
                        child: Text(t('save')),
                      ),
                    ],
                  ),
          );
        },
      ),
    );
  }
}
