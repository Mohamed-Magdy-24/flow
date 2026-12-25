part of '../automation_screens.dart';

class _RunsView extends StatelessWidget {
  const _RunsView();

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocBuilder<RunsCubit, ResourceState<RunsData>>(
      builder: (context, state) {
        final data = state is ResourceLoaded<RunsData> ? state.data : null;
        return Scaffold(
          appBar: _bar(t, context),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              Text(
                t('automationTabsRuns'),
                style: flowText(
                  Tk.tDisplay,
                  w: FontWeight.w600,
                  height: 1.15,
                  letter: -0.68,
                ),
              ),
              const SizedBox(height: Tk.s2),
              Text(
                t('automationRunsSubtitle'),
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
              const SizedBox(height: Tk.s4),
              if (state is ResourceFailed<RunsData>)
                FlowCard(
                  child: Text(
                    t(state.failure.messageKey),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              if (state is ResourceLoading<RunsData>)
                const FlowCard(child: Center(child: FlowLoading(size: 64))),
              if (data != null && data.runs.isEmpty)
                FlowCard(
                  child: Text(
                    t('automationRunsEmpty'),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              for (final run in data?.runs ?? const <JsonMap>[]) ...[
                FlowCard(
                  onTap: () => Navigator.of(context).push(
                    flowRoute(
                      (_) => AutomationRunScreen(runId: '${run['id']}'),
                    ),
                  ),
                  child: _RunCard(
                    t: t,
                    run: run,
                    workflow: data?.workflowOf(run),
                  ),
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
