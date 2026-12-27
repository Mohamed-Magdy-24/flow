import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_sheet.dart';

/// The roles, factories and department a new person starts with.
class UserCreateChoices extends StatelessWidget {
  const UserCreateChoices({
    super.key,
    required this.strings,
    required this.roles,
    required this.selectedRoles,
    required this.sites,
    required this.selectedSites,
    required this.departments,
    required this.departmentId,
    required this.onRole,
    required this.onSite,
    required this.onDepartment,
  });

  final Strings strings;
  final List<String> roles;
  final Set<String> selectedRoles;
  final List<SettingsSiteDto> sites;
  final Set<String> selectedSites;
  final List<SettingsDepartmentDto> departments;
  final String? departmentId;
  final void Function(String role, bool selected) onRole;
  final void Function(String siteId, bool selected) onSite;
  final ValueChanged<String?> onDepartment;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        strings('settings.roles'),
        style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
      ),
      Wrap(
        spacing: Tk.s2,
        children: [
          for (final role in roles)
            FilterChip(
              label: Text(strings('roles.$role')),
              selected: selectedRoles.contains(role),
              onSelected: (selected) => onRole(role, selected),
            ),
        ],
      ),
      const SizedBox(height: Tk.s3),
      Text(
        strings('settings.sites'),
        style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
      ),
      Wrap(
        spacing: Tk.s2,
        children: [
          for (final site in sites)
            FilterChip(
              label: Text(site.code),
              selected: selectedSites.contains(site.id),
              onSelected: (selected) => onSite(site.id, selected),
            ),
        ],
      ),
      const SizedBox(height: Tk.s3),
      DepartmentDropdown(
        strings: strings,
        departments: departments,
        value: departmentId,
        onChanged: onDepartment,
      ),
    ],
  );
}
