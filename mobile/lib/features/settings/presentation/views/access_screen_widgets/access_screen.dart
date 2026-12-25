part of '../access_screen.dart';

class AccessScreen extends StatelessWidget {
  const AccessScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => AccessCubit(context.read<AdminRepository>()),
      child: Scaffold(
        appBar: adminBar(t, context),
        body: BlocBuilder<AccessCubit, ResourceState<AccessData>>(
          builder: (context, state) {
            if (state is ResourceLoading<AccessData>) {
              return const Padding(
                padding: EdgeInsets.all(Tk.s4),
                child: FlowCard(child: Center(child: FlowLoading(size: 64))),
              );
            }
            if (state is ResourceFailed<AccessData>) {
              return Padding(
                padding: const EdgeInsets.all(Tk.s4),
                child: FlowFailed(
                  message: failureText(t, state.failure),
                  onRetry: () => context.read<AccessCubit>().reload(),
                  retryLabel: t('retry'),
                ),
              );
            }
            final data = (state as ResourceLoaded<AccessData>).data;
            final users = ((data.users['items'] as List<dynamic>?) ?? const [])
                .cast<Map<String, dynamic>>();
            return ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                adminPageTitle(t, t('access.title'), t('access.subtitle')),
                const SizedBox(height: Tk.s4),
                if (users.isEmpty) FlowEmpty(t('access.noUsers')),
                for (final u in users)
                  Padding(
                    padding: const EdgeInsets.only(bottom: Tk.s3),
                    child: FlowCard(
                      onTap: () async {
                        final cubit = context.read<AccessCubit>();
                        final ok = await showModalBottomSheet<bool>(
                          context: context,
                          isScrollControlled: true,
                          backgroundColor: Palette.surface,
                          builder: (_) => _AccessSheet(
                            user: u,
                            options: data.options,
                            cubit: cubit,
                          ),
                        );
                        if (ok == true && context.mounted) cubit.reload();
                      },
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${u['fullName']}',
                                  style: flowText(Tk.tMd, w: FontWeight.w600),
                                ),
                                Text(
                                  '${u['email']}',
                                  textDirection: TextDirection.ltr,
                                  style: flowText(Tk.tXs, color: Palette.muted),
                                ),
                                Text(
                                  '${t('access.canCreate')}: ${((u['typeCodes'] as List<dynamic>?) ?? const []).isEmpty ? t('access.none') : (u['typeCodes'] as List).join(' · ')}',
                                  style: flowText(Tk.tXs, color: Palette.muted),
                                ),
                              ],
                            ),
                          ),
                          FlowBadge(
                            ((u['typeCodes'] as List<dynamic>?) ?? const [])
                                    .isEmpty
                                ? t('access.pending')
                                : t('access.active'),
                            tone:
                                ((u['typeCodes'] as List<dynamic>?) ?? const [])
                                    .isEmpty
                                ? Tone.warning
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
