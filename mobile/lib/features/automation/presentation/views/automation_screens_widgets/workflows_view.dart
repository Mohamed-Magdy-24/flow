part of '../automation_screens.dart';

class _WorkflowsView extends StatelessWidget {
  const _WorkflowsView();

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocSelector<WorkflowsCubit, ResourceState<List<PayloadDto>>, ResourceState<List<PayloadDto>>>(selector: (state) => state, 
      builder: (context, state) {
        final rows = state is ResourceLoaded<List<PayloadDto>>
            ? state.data
            : const <PayloadDto>[];
        return Scaffold(
          appBar: _bar(t, context),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              Text(
                t('automationTitle'),
                style: flowText(
                  Tk.tDisplay,
                  w: FontWeight.w600,
                  height: 1.15,
                  letter: -0.68,
                ),
              ),
              const SizedBox(height: Tk.s2),
              Text(
                t('automationReadOnlyWorkflows'),
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
              const SizedBox(height: Tk.s4),
              if (state is ResourceFailed<List<PayloadDto>>)
                FlowCard(
                  child: Text(
                    t(state.failure.messageKey),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              if (state is! ResourceLoading<List<PayloadDto>> &&
                  state is! ResourceFailed<List<PayloadDto>> &&
                  rows.isEmpty)
                FlowCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        t('automationWorkflowsEmpty'),
                        style: flowText(Tk.tSm, w: FontWeight.w600),
                      ),
                      const SizedBox(height: Tk.s2),
                      Text(
                        t('automationWorkflowsEmptyBody'),
                        style: flowText(
                          Tk.tXs,
                          color: Palette.muted,
                          height: 1.5,
                        ),
                      ),
                    ],
                  ),
                ),
              for (final w in rows) ...[
                FlowCard(
                  child: _WorkflowCard(t: t, workflow: w),
                ),
                const SizedBox(height: Tk.s3),
              ],
              if (state is ResourceLoading<List<PayloadDto>>)
                FlowLoadingView(size: 64, inCard: true),
            ],
          ),
        );
      },
    );
  }
}
