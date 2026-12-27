part of '../factories_screen.dart';

class FactoriesScreen extends StatelessWidget {
  const FactoriesScreen({super.key});

  Widget _body(
    BuildContext context,
    Strings t,
    ResourceState<List<PayloadDto>> state,
  ) {
    final items = state is ResourceLoaded<List<PayloadDto>>
        ? state.data
        : const <PayloadDto>[];
    return ListView(
      padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
      children: [
        adminPageTitle(
          t,
          t('settings.factoriesTitle'),
          t('settings.factoriesSubtitle'),
        ),
        const SizedBox(height: Tk.s4),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: FilledButton(
            onPressed: () async {
              final cubit = context.read<FactoriesCubit>();
              final ok = await showModalBottomSheet<bool>(
                context: context,
                isScrollControlled: true,
                backgroundColor: Palette.surface,
                builder: (_) => _FactorySheet(cubit: cubit),
              );
              if (ok == true) cubit.reload();
            },
            child: Text(t('settings.newFactory')),
          ),
        ),
        const SizedBox(height: Tk.s4),
        if (state is ResourceLoading<List<PayloadDto>>)
          FlowLoadingView(size: 64, inCard: true)
        else if (state is ResourceFailed<List<PayloadDto>>)
          FlowFailed(
            message: failureText(t, state.failure),
            onRetry: () => context.read<FactoriesCubit>().reload(),
            retryLabel: t('retry'),
          ),
        for (final si in items)
          Padding(
            padding: const EdgeInsets.only(bottom: Tk.s3),
            child: FlowCard(
              onTap: () async {
                final cubit = context.read<FactoriesCubit>();
                final ok = await showModalBottomSheet<bool>(
                  context: context,
                  isScrollControlled: true,
                  backgroundColor: Palette.surface,
                  builder: (_) => _FactorySheet(site: si, cubit: cubit),
                );
                if (ok == true) cubit.reload();
              },
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${si.value('code')} · ${t.isAr ? si.value('nameAr') : si.value('nameEn')}',
                          style: flowText(Tk.tMd, w: FontWeight.w600),
                        ),
                        if ('${si.value('address') ?? ''}'.isNotEmpty)
                          Text(
                            '${si.value('address')}',
                            style: flowText(Tk.tXs, color: Palette.muted),
                          ),
                      ],
                    ),
                  ),
                  FlowBadge(
                    si.value('active') == false ? t('inactive') : t('active'),
                    tone: si.value('active') == false ? Tone.neutral : Tone.success,
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => FactoriesCubit(context.read<AdminRepository>()),
      child: Scaffold(
        appBar: adminBar(t, context),
        body: BlocSelector<FactoriesCubit, ResourceState<List<PayloadDto>>, ResourceState<List<PayloadDto>>>(selector: (state) => state, 
          builder: (context, state) => _body(context, t, state),
        ),
      ),
    );
  }
}
