import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capabilities_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capability_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen_widgets/capability_value_segment.dart';

/// One capability: its name and the default / allow / deny choice.
class CapabilityCard extends StatelessWidget {
  const CapabilityCard({
    super.key,
    required this.strings,
    required this.row,
    required this.onChoose,
  });

  final Strings strings;
  final CapabilityRowDto row;
  final ValueChanged<CapabilityValue> onChoose;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s2),
    child: FlowCard(
      padding: const EdgeInsets.all(Tk.s4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            strings(row.capability.nameKey),
            style: flowText(Tk.tSm, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s3),
          CapabilityValueSegment(
            strings: strings,
            row: row,
            onChoose: onChoose,
          ),
        ],
      ),
    ),
  );
}

/// The heading over one area's capabilities.
class CapabilityAreaHeader extends StatelessWidget {
  const CapabilityAreaHeader({
    super.key,
    required this.strings,
    required this.group,
  });

  final Strings strings;
  final CapabilityAreaGroupDto group;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s5, bottom: Tk.s2),
    child: Row(
      children: [
        Icon(group.area.icon, size: 16, color: Palette.muted),
        const SizedBox(width: Tk.s2),
        Expanded(
          child: Text(
            strings(group.labelKey),
            style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.muted),
          ),
        ),
      ],
    ),
  );
}
