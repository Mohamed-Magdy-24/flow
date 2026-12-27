import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/capabilities_state.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capabilities_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capability_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen_widgets/capability_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen_widgets/capability_departments_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen_widgets/capability_read_only_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen_widgets/capability_scope_card.dart';

/// The loaded capabilities page, composed from the view DTO.
class CapabilitiesPage extends StatelessWidget {
  const CapabilitiesPage({
    super.key,
    required this.strings,
    required this.user,
    required this.state,
    required this.dto,
    required this.onScope,
    required this.onDuration,
    required this.onChoose,
    required this.onDepartment,
    required this.onReadOnly,
    required this.onSave,
  });

  final Strings strings;
  final SettingsUserDto user;
  final CapabilitiesState state;
  final CapabilitiesViewDto dto;
  final ValueChanged<String> onScope;
  final ValueChanged<CapabilityDuration> onDuration;
  final void Function(String key, CapabilityValue value) onChoose;
  final void Function(String id, bool selected) onDepartment;
  final ValueChanged<bool> onReadOnly;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
    children: [
      Text(
        strings('capabilities.title').replaceAll('{name}', user.fullName),
        style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2),
      ),
      const SizedBox(height: Tk.s2),
      Text(
        strings('capabilities.note'),
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
      const SizedBox(height: Tk.s4),
      CapabilityScopeCard(
        strings: strings,
        scope: state.scope,
        sites: dto.sites,
        duration: state.dur,
        onScope: onScope,
        onDuration: onDuration,
      ),
      for (final group in dto.groups) ...[
        CapabilityAreaHeader(strings: strings, group: group),
        for (final row in group.rows)
          CapabilityCard(
            strings: strings,
            row: row,
            onChoose: (value) => onChoose(row.capability.key, value),
          ),
        if (group.showDepartments)
          CapabilityDepartmentsCard(
            strings: strings,
            departments: dto.departments,
            selectedIds: dto.selectedDepartments,
            onToggle: onDepartment,
          ),
      ],
      const SizedBox(height: Tk.s5),
      CapabilityReadOnlyCard(strings: strings, onReadOnly: onReadOnly),
      const SizedBox(height: Tk.s4),
      FilledButton(
        onPressed: state.saving ? null : onSave,
        child: Text(strings('save')),
      ),
    ],
  );
}
