import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capabilities_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capability_dtos.dart';

/// The default / allow / deny choice for one capability.
class CapabilityValueSegment extends StatelessWidget {
  const CapabilityValueSegment({
    super.key,
    required this.strings,
    required this.row,
    required this.onChoose,
  });

  final Strings strings;
  final CapabilityRowDto row;
  final ValueChanged<CapabilityValue> onChoose;

  @override
  Widget build(BuildContext context) => Container(
    decoration: BoxDecoration(
      color: Palette.bg,
      border: Border.all(color: Palette.border),
      borderRadius: BorderRadius.circular(Tk.rMd),
    ),
    padding: const EdgeInsets.all(2),
    child: Row(
      children: [
        for (final value in CapabilityValue.values)
          CapabilityValueChip(
            label: row.labelFor(value, strings),
            chosen: row.current == value,
            tone: value.tone,
            onTap: () => onChoose(value),
          ),
      ],
    ),
  );
}

/// One choice inside the segment, filled with its tone when chosen.
class CapabilityValueChip extends StatelessWidget {
  const CapabilityValueChip({
    super.key,
    required this.label,
    required this.chosen,
    required this.tone,
    required this.onTap,
  });

  final String label;
  final bool chosen;
  final Color tone;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Expanded(
    child: Semantics(
      button: true,
      selected: chosen,
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: Tk.s2),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: chosen ? tone : Tk.transparent,
            borderRadius: BorderRadius.circular(Tk.rMd),
          ),
          child: Text(
            label,
            style: flowText(
              Tk.tXs,
              w: FontWeight.w600,
              color: chosen ? Palette.inverseText : Palette.muted,
            ),
          ),
        ),
      ),
    ),
  );
}
