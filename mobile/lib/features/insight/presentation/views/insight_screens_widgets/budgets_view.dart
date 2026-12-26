part of '../insight_screens.dart';

class _BudgetsView extends StatelessWidget {
  const _BudgetsView();

  Widget _body(
    BuildContext context,
    Strings t,
    BudgetsCubit cubit,
    ResourceState<List<PayloadDto>> state,
    List<PayloadDto> rows,
  ) {
    return Scaffold(
      appBar: _bar(t, context),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
        children: [
          Text(
            t('budgetsTitle'),
            style: flowText(
              Tk.tDisplay,
              w: FontWeight.w600,
              height: 1.15,
              letter: -0.68,
            ),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('budgetsSubtitle'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('budgetsReadOnly'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s4),
          Row(
            children: [
              RoundIconButton(
                icon: LucideIcons.chevronRight,
                tooltip: t('budgetsPreviousYear'),
                onPressed: () => cubit.moveYear(-1),
              ),
              Expanded(
                child: Text(
                  Strings.ltr('${cubit.year}'),
                  textAlign: TextAlign.center,
                  style: flowText(Tk.tLg, w: FontWeight.w600),
                ),
              ),
              RoundIconButton(
                icon: LucideIcons.chevronLeft,
                tooltip: t('budgetsNextYear'),
                onPressed: () => cubit.moveYear(1),
              ),
            ],
          ),
          const SizedBox(height: Tk.s4),
          if (state is ResourceFailed<List<PayloadDto>>)
            FlowCard(
              child: Text(
                t(state.failure.messageKey),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
          if (state is ResourceLoading<List<PayloadDto>>)
            FlowLoadingView(size: 64, inCard: true),
          if (state is ResourceLoaded<List<PayloadDto>> && rows.isEmpty)
            FlowCard(
              child: Text(
                t('budgetsEmpty'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
          for (final line in rows) ...[
            FlowCard(
              child: _BudgetCard(t: t, line: line),
            ),
            const SizedBox(height: Tk.s3),
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocSelector<BudgetsCubit, ResourceState<List<PayloadDto>>, ResourceState<List<PayloadDto>>>(selector: (state) => state, 
      builder: (context, state) {
        final cubit = context.read<BudgetsCubit>();
        final rows = state is ResourceLoaded<List<PayloadDto>>
            ? state.data
            : const <PayloadDto>[];
        return _body(context, t, cubit, state, rows);
      },
    );
  }
}
