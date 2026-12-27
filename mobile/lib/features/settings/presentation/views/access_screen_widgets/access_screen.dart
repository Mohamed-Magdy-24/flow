part of '../access_screen.dart';

class AccessScreen extends StatelessWidget {
  const AccessScreen({super.key});

  Widget _body(
    BuildContext context,
    Strings t,
    ResourceState<AccessData> state,
  ) {
    if (state is ResourceLoading<AccessData>) {
      return const Padding(
        padding: EdgeInsets.all(Tk.s4),
        child: FlowLoadingView(size: 64, inCard: true),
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
    final users = ((data.users.value('items') as List<dynamic>?) ?? const [])
        .cast<PayloadDto>();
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
                          '${u.value('fullName')}',
                          style: flowText(Tk.tMd, w: FontWeight.w600),
                        ),
                        Text(
                          '${u.value('email')}',
                          textDirection: TextDirection.ltr,
                          style: flowText(Tk.tXs, color: Palette.muted),
                        ),
                        Text(
                          '${t('access.canCreate')}: ${((u.value('typeCodes') as List<dynamic>?) ?? const []).isEmpty ? t('access.none') : u.strings('typeCodes').join(' · ')}',
                          style: flowText(Tk.tXs, color: Palette.muted),
                        ),
                      ],
                    ),
                  ),
                  FlowBadge(
                    ((u.value('typeCodes') as List<dynamic>?) ?? const []).isEmpty
                        ? t('access.pending')
                        : t('access.active'),
                    tone:
                        ((u.value('typeCodes') as List<dynamic>?) ?? const []).isEmpty
                        ? Tone.warning
                        : Tone.success,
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
      create: (context) => AccessCubit(context.read<AdminRepository>()),
      child: Scaffold(
        appBar: adminBar(t, context),
        body: BlocSelector<AccessCubit, ResourceState<AccessData>, ResourceState<AccessData>>(selector: (state) => state, builder: (context, state) => _body(context, t, state),
        ),
      ),
    );
  }
}
