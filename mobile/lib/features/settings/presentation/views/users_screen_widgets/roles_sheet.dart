import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/access_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_sheet.dart';

/// Edit one person's roles. At least one role must stay ticked to save.
class RolesSheet extends StatefulWidget {
  const RolesSheet({
    super.key,
    required this.strings,
    required this.user,
    required this.roles,
    required this.cubit,
  });

  final Strings strings;
  final SettingsUserDto user;
  final List<String> roles;
  final UsersCubit cubit;

  @override
  State<RolesSheet> createState() => _RolesSheetState();
}

class _RolesSheetState extends State<RolesSheet> {
  late final Set<String> _selected = {...widget.user.roleCodes};
  bool _busy = false;

  Strings get _t => widget.strings;

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await widget.cubit.setUserRoles(widget.user.id, _selected.toList());
      if (!mounted) return;
      gToast(context, _t('settings.saved'));
      FlowPop.safePop<Object?>(context, true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      gToast(context, failureText(_t, e));
    }
  }

  @override
  Widget build(BuildContext context) => AdminSheetLayout(
    title: _t('settings.editRolesFor')
        .replaceAll('{name}', widget.user.fullName),
    children: [
      AdminCheckList(
        options: [
          for (final role in widget.roles)
            AccessCheckOptionDto(id: role, label: _t('roles.$role')),
        ],
        selectedIds: _selected,
        onToggle: (id, selected) =>
            setState(() => selected ? _selected.add(id) : _selected.remove(id)),
      ),
      const SizedBox(height: Tk.s3),
      AdminSheetActions(
        cancelLabel: _t('cancel'),
        saveLabel: _t('save'),
        onCancel: () => FlowPop.safePop<Object?>(context, false),
        onSave: _selected.isEmpty || _busy ? null : _save,
      ),
    ],
  );
}
