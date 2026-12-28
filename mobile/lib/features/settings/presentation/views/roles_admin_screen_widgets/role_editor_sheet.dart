import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/roles_admin_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/role_draft_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/roles_admin_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/roles_admin_screen_widgets/role_editor_fields.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_sheet.dart';

/// Create or edit one role, the web dialog as a sheet: identity,
/// flags and claim scope, then the default capability bundle.
class RoleEditorSheet extends StatelessWidget {
  const RoleEditorSheet({
    super.key,
    required this.strings,
    required this.seed,
    required this.groups,
    required this.cubit,
  });

  final Strings strings;
  final RoleDraftDto seed;
  final List<CapabilityGroupDto> groups;
  final RolesAdminCubit cubit;

  Future<void> _save(BuildContext context) async {
    final draft = context.read<RoleDraftCubit>().state;
    final navigator = Navigator.of(context);
    if (await cubit.save(draft)) navigator.pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return BlocProvider(
      create: (_) => RoleDraftCubit(seed),
      child: BlocSelector<RoleDraftCubit, RoleDraftDto, RoleDraftDto>(
        selector: (draft) => draft,
        builder: (context, draft) {
          final view = RoleEditorViewDto.fromDraft(draft, t);
          return AdminSheetLayout(
            title: view.title,
            children: [
              const SizedBox(height: Tk.s3),
              RoleIdentityFields(strings: t, draft: draft),
              const SizedBox(height: Tk.s4),
              RoleFlagFields(strings: t, draft: draft),
              const SizedBox(height: Tk.s4),
              RoleBundleFields(strings: t, draft: draft, groups: groups),
              const SizedBox(height: Tk.s4),
              AdminSheetActions(
                cancelLabel: t('common.cancel'),
                saveLabel: t('common.save'),
                onCancel: () => Navigator.of(context).pop(false),
                onSave: view.canSave ? () => _save(context) : null,
              ),
            ],
          );
        },
      ),
    );
  }
}
