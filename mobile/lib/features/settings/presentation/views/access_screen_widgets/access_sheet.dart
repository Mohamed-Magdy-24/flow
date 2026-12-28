import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/access_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/access_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_sheet.dart';

/// Give one person the document types, factories and department they need.
class AccessSheet extends StatefulWidget {
  const AccessSheet({
    super.key,
    required this.strings,
    required this.user,
    required this.options,
    required this.cubit,
  });

  final Strings strings;
  final SettingsUserDto user;
  final AccessOptionsDto options;
  final AccessCubit cubit;

  @override
  State<AccessSheet> createState() => _AccessSheetState();
}

class _AccessSheetState extends State<AccessSheet> {
  late final Set<String> _types = {...widget.user.typeCodes};
  late final Set<String> _sites = {...widget.user.siteIds};
  late String? _departmentId = widget.user.departmentId;
  bool _busy = false;

  Strings get _t => widget.strings;

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      final pending = await widget.cubit.saveAccess(
        widget.user.id,
        AccessGrantDraft(
          typeCodes: _types,
          siteIds: _sites,
          departmentId: _departmentId,
        ),
      );
      if (!mounted) return;
      gToast(
        context,
        _t(pending == null ? 'access.saved' : 'pendingChanges.submitted'),
      );
      FlowPop.safePop<Object?>(context, true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      gToast(context, failureText(_t, e));
    }
  }

  @override
  Widget build(BuildContext context) => AdminSheetLayout(
    title: _t('access.editFor').replaceAll('{name}', widget.user.fullName),
    children: [
      const SizedBox(height: Tk.s3),
      AdminCheckList(
        label: _t('access.types'),
        options: widget.options.types,
        selectedIds: _types,
        onToggle: (id, selected) =>
            setState(() => selected ? _types.add(id) : _types.remove(id)),
      ),
      const SizedBox(height: Tk.s3),
      AdminCheckList(
        label: _t('access.sites'),
        options: widget.options.sites,
        selectedIds: _sites,
        onToggle: (id, selected) =>
            setState(() => selected ? _sites.add(id) : _sites.remove(id)),
      ),
      const SizedBox(height: Tk.s3),
      DepartmentDropdown(
        strings: _t,
        departments: widget.options.departments,
        value: _departmentId,
        onChanged: (value) => setState(() => _departmentId = value),
      ),
      Text(
        _t('access.departmentHint'),
        style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
      ),
      const SizedBox(height: Tk.s4),
      AdminSheetActions(
        cancelLabel: _t('cancel'),
        saveLabel: _t('save'),
        onCancel: () => FlowPop.safePop<Object?>(context, false),
        onSave: _busy ? null : _save,
      ),
    ],
  );
}
