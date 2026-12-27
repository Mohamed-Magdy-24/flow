import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';

/// The departments this person may see, under the visibility area.
class CapabilityDepartmentsCard extends StatelessWidget {
  const CapabilityDepartmentsCard({
    super.key,
    required this.strings,
    required this.departments,
    required this.selectedIds,
    required this.onToggle,
  });

  final Strings strings;
  final List<SettingsDepartmentDto> departments;
  final Set<String> selectedIds;
  final void Function(String id, bool selected) onToggle;

  @override
  Widget build(BuildContext context) => FlowCard(
    padding: const EdgeInsets.all(Tk.s4),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(LucideIcons.building2, size: 16),
            const SizedBox(width: Tk.s2),
            Expanded(
              child: Text(
                strings('capabilities.departments'),
                style: flowText(Tk.tSm, w: FontWeight.w600),
              ),
            ),
          ],
        ),
        const SizedBox(height: Tk.s3),
        Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          children: [
            for (final department in departments)
              FilterChip(
                label: Text(department.nameFor(strings.isAr)),
                selected: selectedIds.contains(department.id),
                onSelected: (selected) => onToggle(department.id, selected),
              ),
          ],
        ),
      ],
    ),
  );
}
