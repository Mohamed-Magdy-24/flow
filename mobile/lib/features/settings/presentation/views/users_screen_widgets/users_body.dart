import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/users_screen_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/roles_sheet.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/user_account_action_flow.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/user_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/user_create_sheet.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/user_sites_sheet.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/users_list_header.dart';

/// The users list: title, new-person button, then one card per person.
/// Payloads become DTOs here; the cards only render them.
class UsersBody extends StatelessWidget {
  const UsersBody({
    super.key,
    required this.strings,
    required this.permissions,
    required this.myId,
  });

  final Strings strings;
  final UsersScreenDto permissions;
  final String? myId;

  Future<void> _createUser(BuildContext context) async {
    final cubit = context.read<UsersCubit>();
    final sites = await cubit.sites;
    final departments = await cubit.depts;
    if (!context.mounted) return;
    await openUserSheet(
      context,
      cubit: cubit,
      sheet: UserCreateSheet(
        strings: strings,
        roles: permissions.visibleRoles,
        sites: sites,
        departments: departments,
        cubit: cubit,
      ),
    );
  }

  Future<void> _editSites(BuildContext context, SettingsUserDto user) async {
    final cubit = context.read<UsersCubit>();
    final sites = await cubit.sites;
    if (!context.mounted) return;
    await openUserSheet(
      context,
      cubit: cubit,
      sheet: UserSitesSheet(
        strings: strings,
        user: user,
        sites: sites,
        cubit: cubit,
      ),
    );
  }

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        UsersCubit,
        ResourceState<List<SettingsUserDto>>,
        ResourceState<List<SettingsUserDto>>
      >(
        selector: (state) => state,
        builder: (context, state) {
          final users = state is ResourceLoaded<List<SettingsUserDto>>
              ? state.data
              : const <SettingsUserDto>[];
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              UsersListHeader(
                strings: strings,
                canManageRoles: permissions.canManageRoles,
                onCreateUser: () => _createUser(context),
              ),
              if (state is ResourceLoading<List<SettingsUserDto>>)
                const FlowLoadingView(size: 64, inCard: true)
              else if (state is ResourceFailed<List<SettingsUserDto>>)
                FlowFailed(
                  message: failureText(strings, state.failure),
                  onRetry: () => context.read<UsersCubit>().reload(),
                  retryLabel: strings('retry'),
                ),
              for (final user in users)
                UserCard(
                  strings: strings,
                  user: user,
                  permissions: permissions,
                  myId: myId,
                  onCapabilities: () => context.pushNamed(
                    FlowRoute.capabilities.name,
                    extra: user.payload,
                  ),
                  onEditRoles: () => openUserSheet(
                    context,
                    cubit: context.read<UsersCubit>(),
                    sheet: RolesSheet(
                      strings: strings,
                      user: user,
                      roles: permissions.visibleRoles,
                      cubit: context.read<UsersCubit>(),
                    ),
                  ),
                  onEditSites: () => _editSites(context, user),
                  onAccountAction: (action) => runUserAccountAction(
                    context,
                    strings: strings,
                    cubit: context.read<UsersCubit>(),
                    user: user,
                    action: action,
                  ),
                ),
            ],
          );
        },
      );
}
