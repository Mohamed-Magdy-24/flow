part of '../insight_screens.dart';

class _DepartmentsView extends StatelessWidget {
  const _DepartmentsView();

  Widget _body(
    BuildContext context,
    Strings t,
    ResourceState<PayloadDto> state,
    List<PayloadDto> rows,
  ) {
    return Scaffold(
      appBar: _bar(t, context),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
        children: [
          Text(
            t('navDashboards'),
            style: flowText(
              Tk.tDisplay,
              w: FontWeight.w600,
              height: 1.15,
              letter: -0.68,
            ),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('dashboardByDepartment'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('dashboardsListOnly'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s4),
          if (state is ResourceFailed<PayloadDto>)
            FlowCard(
              child: Text(
                t(state.failure.messageKey),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
          if (state is ResourceLoading<PayloadDto>)
            FlowLoadingView(size: 64, inCard: true),
          if (state is ResourceLoaded<PayloadDto> && rows.isEmpty)
            FlowCard(
              child: Text(
                t('dashboardEmpty'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
          if (rows.isNotEmpty)
            FlowCard(
              child: Column(
                children: [
                  for (final row in rows) ...[
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: Tk.s2),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              _name(t, row, 'department').isEmpty
                                  ? t('dashboardByDepartment')
                                  : _name(t, row, 'department'),
                              style: flowText(Tk.tSm, w: FontWeight.w600),
                            ),
                          ),
                          Text(
                            '${_count(t, row.value('count'))} · ${_money(t, row.value('amount'), 'EGP')}',
                            textDirection: TextDirection.ltr,
                            style: flowText(Tk.tXs, color: Palette.muted),
                          ),
                        ],
                      ),
                    ),
                    if (row != rows.last) const Divider(height: Tk.s4),
                  ],
                ],
              ),
            ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocSelector<DepartmentsCubit, ResourceState<PayloadDto>, ResourceState<PayloadDto>>(selector: (state) => state, builder: (context, state) {
        final rows = state is ResourceLoaded<PayloadDto>
            ? state.data.list('byDepartment')
            : const <PayloadDto>[];
        return _body(context, t, state, rows);
      },
    );
  }
}
