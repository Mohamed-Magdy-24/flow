part of '../home_screen.dart';

extension _HomeBodyParts2Section5 on _HomeBody {
  Widget _homeBodyPagePartSection5(
    BuildContext context,
    HomeCubit cubit,
    dynamic first,
    dynamic greeting,
    ResourceFailed<HomeSummary> state,
    Strings t,
  ) {
    return FlowRefreshIndicator(
      onRefresh: cubit.reload,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(
          context.pagePad,
          Tk.s5,
          context.pagePad,
          Tk.s8,
        ),
        children: [
          PageIn(
            child: Text(
              '$greeting${t.isAr ? '، ' : ', '}${Strings.iso((first as String))}',
              style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2),
            ),
          ),
          const SizedBox(height: Tk.s4),
          FlowFailed(
            message: state.failure.sentence(t),
            onRetry: cubit.reload,
            retryLabel: t('retry'),
          ),
        ],
      ),
    );
  }
}
