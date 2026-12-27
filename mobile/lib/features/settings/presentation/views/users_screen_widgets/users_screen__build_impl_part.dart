// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../users_screen.dart';

extension _UsersScreenParts2 on UsersScreen {
  Widget _buildImpl(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    final details = roleDetails.isNotEmpty
        ? roleDetails
        : AppConfig.fallbackRoleDetails;
    final grantOnly = {
      for (final r in details)
        if (r.boolean('adminGrantOnly') == true) '${r.value('code')}',
    };
    final roles = roleCatalog
        .where((r) => eff['users.delete'] == true || !grantOnly.contains(r))
        .toList();
    return BlocProvider(
      create: (context) => UsersCubit(
        context.read<AdminRepository>(),
        includeDisabled: eff['users.suspend'] == true,
      ),
      child: Scaffold(
        appBar: adminBar(t, context),
        body: BlocSelector<UsersCubit, ResourceState<List<PayloadDto>>, ResourceState<List<PayloadDto>>>(selector: (state) => state, 
          builder: (context, state) {
            final users = state is ResourceLoaded<List<PayloadDto>>
                ? state.data
                : const <PayloadDto>[];
            return ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                adminPageTitle(
                  t,
                  t('settings.usersPageTitle'),
                  t('settings.usersPageSubtitle'),
                ),
                const SizedBox(height: Tk.s4),
                if (eff.boolean('manageUserRoles') == true) ...[
                  Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: FilledButton(
                      onPressed: () async {
                        final cubit = context.read<UsersCubit>();
                        final sites = await cubit.sites,
                            depts = await cubit.depts;
                        _open(
                          context,
                          _UserCreateSheet(
                            roles: roles,
                            sites: sites,
                            depts: depts,
                            cubit: cubit,
                          ),
                        );
                      },
                      child: Text(t('settings.newUser')),
                    ),
                  ),
                  const SizedBox(height: Tk.s4),
                ],
                if (state is ResourceLoading<List<PayloadDto>>)
                  FlowLoadingView(size: 64, inCard: true)
                else if (state is ResourceFailed<List<PayloadDto>>)
                  FlowFailed(
                    message: failureText(t, state.failure),
                    onRetry: () => context.read<UsersCubit>().reload(),
                    retryLabel: t('retry'),
                  ),
                for (final u in users)
                  Padding(
                    padding: const EdgeInsets.only(bottom: Tk.s3),
                    child: FlowCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  '${u.value('fullName')}',
                                  style: flowText(Tk.tMd, w: FontWeight.w600),
                                ),
                              ),
                              if (u.hasValue('status'))
                                FlowBadge(
                                  u.value('status') == 'disabled'
                                      ? t('g.suspended')
                                      : t('g.active'),
                                  tone: u.value('status') == 'disabled'
                                      ? Tone.danger
                                      : Tone.success,
                                ),
                            ],
                          ),
                          Text(
                            '${u.value('email')}',
                            textDirection: TextDirection.ltr,
                            style: flowText(Tk.tXs, color: Palette.muted),
                          ),
                          const SizedBox(height: Tk.s2),
                          Wrap(
                            spacing: Tk.s1,
                            runSpacing: Tk.s1,
                            children: [
                              for (final r
                                  in (u.value('roleCodes') as List? ?? const []))
                                FlowBadge(t('roles.$r'), tone: Tone.neutral),
                            ],
                          ),
                          if (eff.boolean('manageUserRoles') == true)
                            Row(
                              mainAxisAlignment: MainAxisAlignment.end,
                              children: [
                                TextButton(
                                  onPressed: () => context.pushNamed(
                                    FlowRoute.capabilities.name,
                                    extra: u,
                                  ),
                                  child: Text(t('capabilities.button')),
                                ),
                                TextButton(
                                  onPressed: () => _open(
                                    context,
                                    _RolesSheet(
                                      user: u,
                                      roles: roles,
                                      cubit: context.read<UsersCubit>(),
                                    ),
                                  ),
                                  child: Text(t('settings.editRoles')),
                                ),
                                TextButton(
                                  onPressed: () async {
                                    final cubit = context.read<UsersCubit>();
                                    final sites = await cubit.sites;
                                    _open(
                                      context,
                                      _UserSitesSheet(
                                        user: u,
                                        sites: sites,
                                        cubit: cubit,
                                      ),
                                    );
                                  },
                                  child: Text(t('settings.sites')),
                                ),
                              ],
                            ),
                          if (u.value('id') != myId)
                            _usersScreenBuildImplPartSection1(
                              context,
                              t,
                              u,
                              users,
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
