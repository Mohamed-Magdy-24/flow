import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_simulation_dto.dart';

/// The web canvas's test route on the phone: sample values for the fields
/// the conditions read, then the walk — card by card, with the side each
/// branch took and why it stopped. It only walks the drawing.
class AutomationSimulationPanel extends StatelessWidget {
  const AutomationSimulationPanel({
    super.key,
    required this.dto,
    required this.onInput,
    required this.onRun,
    required this.onClear,
  });

  final AutomationSimulationDto dto;
  final void Function(String field, String value) onInput;
  final VoidCallback onRun;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Icon(LucideIcons.route, size: 18, color: Palette.accent),
            const SizedBox(width: Tk.s2),
            Text(dto.title, style: flowText(Tk.tMd, w: FontWeight.w600)),
          ],
        ),
        const SizedBox(height: Tk.s2),
        Text(
          dto.hint,
          style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
        ),
        for (final field in dto.fields) ...[
          const SizedBox(height: Tk.s3),
          TextFormField(
            key: ValueKey(field.field),
            initialValue: field.value,
            onChanged: (value) => onInput(field.field, value),
            decoration: InputDecoration(
              labelText: field.label,
              hintText: field.field,
            ),
          ),
        ],
        const SizedBox(height: Tk.s4),
        Wrap(
          spacing: Tk.s2,
          children: [
            FilledButton(
              onPressed: dto.canRun ? onRun : null,
              child: Text(dto.goLabel),
            ),
            if (dto.hasResult)
              TextButton(onPressed: onClear, child: Text(dto.clearLabel)),
          ],
        ),
        if (dto.hasResult) ...[
          const SizedBox(height: Tk.s4),
          for (var i = 0; i < dto.steps.length; i++)
            AutomationSimulationStepRow(index: i, step: dto.steps[i]),
          const SizedBox(height: Tk.s2),
          Text(
            dto.stopLine!,
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
        ],
      ],
    ),
  );
}

/// One visited card in the walk, numbered, with its branch side.
class AutomationSimulationStepRow extends StatelessWidget {
  const AutomationSimulationStepRow({
    super.key,
    required this.index,
    required this.step,
  });

  final int index;
  final AutomationSimStepDto step;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s2),
    child: Row(
      children: [
        Text(
          '${index + 1}.',
          style: flowText(Tk.tSm, color: Palette.muted, w: FontWeight.w600),
        ),
        const SizedBox(width: Tk.s2),
        Expanded(child: Text(step.label, style: flowText(Tk.tSm))),
        if (step.sideLabel case final String side) FlowBadge(side),
      ],
    ),
  );
}
