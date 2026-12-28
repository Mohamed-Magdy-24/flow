import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/users_screen_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/user_create_choices.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/user_create_fields.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_sheet.dart';

/// Create a person with their first roles, factories and department.
class UserCreateSheet extends StatefulWidget {
  const UserCreateSheet({
    super.key,
    required this.strings,
    required this.roles,
    required this.sites,
    required this.departments,
    required this.cubit,
  });

  final Strings strings;
  final List<String> roles;
  final List<SettingsSiteDto> sites;
  final List<SettingsDepartmentDto> departments;
  final UsersCubit cubit;

  @override
  State<UserCreateSheet> createState() => _UserCreateSheetState();
}

class _UserCreateSheetState extends State<UserCreateSheet> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final Set<String> _roles = {'standard_user'};
  final Set<String> _sites = {};
  String? _departmentId;
  bool _busy = false;

  Strings get _t => widget.strings;

  NewUserDraft get _draft => NewUserDraft(
    name: _name.text,
    email: _email.text,
    password: _password.text,
    roleCodes: _roles,
    siteIds: _sites,
    departmentId: _departmentId,
  );

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _create() async {
    setState(() => _busy = true);
    try {
      await widget.cubit.createUser(_draft);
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
    title: _t('settings.createUser'),
    children: [
      const SizedBox(height: Tk.s3),
      UserCreateFields(
        strings: _t,
        name: _name,
        email: _email,
        password: _password,
        onChanged: () => setState(() {}),
      ),
      const SizedBox(height: Tk.s3),
      UserCreateChoices(
        strings: _t,
        roles: widget.roles,
        selectedRoles: _roles,
        sites: widget.sites,
        selectedSites: _sites,
        departments: widget.departments,
        departmentId: _departmentId,
        onRole: (role, selected) =>
            setState(() => selected ? _roles.add(role) : _roles.remove(role)),
        onSite: (siteId, selected) => setState(
          () => selected ? _sites.add(siteId) : _sites.remove(siteId),
        ),
        onDepartment: (value) => setState(() => _departmentId = value),
      ),
      const SizedBox(height: Tk.s4),
      AdminSheetActions(
        cancelLabel: _t('cancel'),
        saveLabel: _t('settings.createUser'),
        onCancel: () => FlowPop.safePop<Object?>(context, false),
        onSave: !_draft.isValid || _busy ? null : _create,
      ),
    ],
  );
}
