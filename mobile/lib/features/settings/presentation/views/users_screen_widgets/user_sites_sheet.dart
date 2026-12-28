import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/access_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_sheet.dart';

/// Edit the factories one person belongs to.
class UserSitesSheet extends StatefulWidget {
  const UserSitesSheet({
    super.key,
    required this.strings,
    required this.user,
    required this.sites,
    required this.cubit,
  });

  final Strings strings;
  final SettingsUserDto user;
  final List<SettingsSiteDto> sites;
  final UsersCubit cubit;

  @override
  State<UserSitesSheet> createState() => _UserSitesSheetState();
}

class _UserSitesSheetState extends State<UserSitesSheet> {
  late final Set<String> _selected = {...widget.user.siteIds};
  bool _busy = false;

  Strings get _t => widget.strings;

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await widget.cubit.setUserSites(widget.user.id, _selected.toList());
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
    title: '${widget.user.fullName} · ${_t('settings.sites')}',
    children: [
      AdminCheckList(
        options: [
          for (final site in widget.sites)
            AccessCheckOptionDto(id: site.id, label: site.labelFor(_t.isAr)),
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
        onSave: _busy ? null : _save,
      ),
    ],
  );
}
