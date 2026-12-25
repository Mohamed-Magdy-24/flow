part of '../factories_screen.dart';

class FactoriesScreen extends StatelessWidget {
  const FactoriesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => FactoriesCubit(context.read<AdminRepository>()),
      child: Scaffold(
        appBar: adminBar(t, context),
        body: BlocBuilder<FactoriesCubit, ResourceState<List<JsonMap>>>(
          builder: (context, state) {
            final items = state is ResourceLoaded<List<JsonMap>>
                ? state.data
                : const <JsonMap>[];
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
                if (state is ResourceLoading<List<JsonMap>>)
                  const FlowCard(child: Center(child: FlowLoading(size: 64)))
                else if (state is ResourceFailed<List<JsonMap>>)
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
                                  '${si['code']} · ${t.isAr ? si['nameAr'] : si['nameEn']}',
                                  style: flowText(Tk.tMd, w: FontWeight.w600),
                                ),
                                if ('${si['address'] ?? ''}'.isNotEmpty)
                                  Text(
                                    '${si['address']}',
                                    style: flowText(
                                      Tk.tXs,
                                      color: Palette.muted,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          FlowBadge(
                            si['active'] == false ? t('inactive') : t('active'),
                            tone: si['active'] == false
                                ? Tone.neutral
                                : Tone.success,
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }
}
