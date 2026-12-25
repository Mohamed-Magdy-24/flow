part of '../insight_screens.dart';

class _BudgetsView extends StatelessWidget {
  const _BudgetsView();

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocBuilder<BudgetsCubit, ResourceState<List<JsonMap>>>(
      builder: (context, state) {
        final cubit = context.read<BudgetsCubit>();
        final rows = state is ResourceLoaded<List<JsonMap>>
            ? state.data
            : const <JsonMap>[];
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
              if (state is ResourceFailed<List<JsonMap>>)
                FlowCard(
                  child: Text(
                    t(state.failure.messageKey),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              if (state is ResourceLoading<List<JsonMap>>)
                const FlowCard(child: Center(child: FlowLoading(size: 64))),
              if (state is ResourceLoaded<List<JsonMap>> && rows.isEmpty)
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
      },
    );
  }
}
