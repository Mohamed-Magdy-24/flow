part of '../automation_screens.dart';

class _RunView extends StatelessWidget {
  const _RunView();

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocSelector<RunDetailCubit, ResourceState<PayloadDto>, ResourceState<PayloadDto>>(selector: (state) => state, builder: (context, state) {
        final detail = state is ResourceLoaded<PayloadDto> ? state.data : null;
        return Scaffold(
          appBar: _bar(t, context),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              Text(
                t('automationRunsDetailTitle'),
                style: flowText(
                  Tk.tDisplay,
                  w: FontWeight.w600,
                  height: 1.15,
                  letter: -0.68,
                ),
              ),
              const SizedBox(height: Tk.s2),
              Text(
                t('automationReadOnlyRuns'),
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
              if (detail != null) ...[
                FlowCard(
                  child: Text(
                    verdictLine(t, detail),
                    style: flowText(Tk.tSm, w: FontWeight.w600, height: 1.5),
                  ),
                ),
                const SizedBox(height: Tk.s3),
                _MetaCard(t: t, detail: detail),
                const SizedBox(height: Tk.s3),
                _EventCard(t: t, detail: detail),
                const SizedBox(height: Tk.s3),
                _Steps(t: t, detail: detail),
              ],
            ],
          ),
        );
      },
    );
  }
}
