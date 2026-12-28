import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/roles_admin_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/role_draft_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/roles_admin_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/roles_admin_screen_widgets/role_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/roles_admin_screen_widgets/role_editor_sheet.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Roles administration: position roles are data — create one, set
/// its flags and default capabilities, and it works at once. The web
/// settings screen on the phone, through its endpoints. Shown only
/// to the manageUserRoles grant; the server refuses everyone else.
class RolesAdminScreen extends StatelessWidget {
  const RolesAdminScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => RolesAdminCubit(
      context.read<AdminRepository>(),
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const RolesAdminView(),
  );
}

/// The catalogue list; the editor opens as a sheet over it.
class RolesAdminView extends StatelessWidget {
  const RolesAdminView({super.key});

  Future<void> _edit(
    BuildContext context,
    Strings strings,
    RoleDraftDto seed,
    RolesAdminDataDto data,
  ) async {
    final cubit = context.read<RolesAdminCubit>();
    await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => RoleEditorSheet(
        strings: strings,
        seed: seed,
        groups: data.groups,
        cubit: cubit,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: adminBar(t, context),
      body:
          BlocSelector<
            RolesAdminCubit,
            ResourceState<RolesAdminDataDto>,
            RolesAdminViewDto
          >(
            selector: (state) => RolesAdminViewDto.fromState(state, t),
            builder: (context, dto) => ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                adminPageTitle(
                  t,
                  t('rolesAdmin.title'),
                  t('rolesAdmin.subtitle'),
                ),
                const SizedBox(height: Tk.s4),
                if (dto.data case final data?) ...[
                  Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: FilledButton(
                      onPressed: () =>
                          _edit(context, t, const RoleDraftDto.blank(), data),
                      child: Text(t('rolesAdmin.newRole')),
                    ),
                  ),
                  const SizedBox(height: Tk.s4),
                ],
                if (dto.loading) FlowLoadingView(size: 64, inCard: true),
                if (dto.failureLabel case final message?)
                  FlowFailed(
                    message: message,
                    onRetry: () => context.read<RolesAdminCubit>().reload(),
                    retryLabel: t('retry'),
                  ),
                if (dto.showEmpty) FlowEmpty(t('rolesAdmin.title')),
                for (final row in dto.rows)
                  RoleCard(
                    strings: t,
                    row: row,
                    onEdit: () => _edit(context, t, row.role.draft, dto.data!),
                  ),
              ],
            ),
          ),
    );
  }
}
