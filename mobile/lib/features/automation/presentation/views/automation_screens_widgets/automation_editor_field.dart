import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_patch.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_node_editor_dto.dart';

/// One inspector text field. The key carries the card and field name, so
/// switching cards reseeds the text while typing never fights the cubit
/// rebuild — the simulation panel's pattern.
class AutomationEditorTextField extends StatelessWidget {
  const AutomationEditorTextField({
    super.key,
    required this.fieldKey,
    required this.label,
    required this.value,
    required this.onChanged,
    this.hint,
    this.maxLines = 1,
    this.keyboard,
  });

  final String fieldKey;
  final String label;
  final String value;
  final ValueChanged<String> onChanged;
  final String? hint;
  final int maxLines;
  final TextInputType? keyboard;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3),
    child: TextFormField(
      key: ValueKey(fieldKey),
      initialValue: value,
      maxLines: maxLines,
      keyboardType: keyboard,
      onChanged: onChanged,
      decoration: InputDecoration(labelText: label, hintText: hint),
    ),
  );
}

/// One inspector picker, over the same sheet every form here uses. A
/// current value the options no longer carry stays pickable, so opening
/// the inspector never silently clears what the web saved.
class AutomationEditorPicker extends StatelessWidget {
  const AutomationEditorPicker({
    super.key,
    required this.label,
    required this.value,
    required this.options,
    required this.onChanged,
    this.allowEmpty = false,
  });

  final String label;
  final String value;
  final List<AutomationEditorOptionDto> options;
  final ValueChanged<String> onChanged;
  final bool allowEmpty;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3),
    child: FlowPicker(
      label: label,
      placeholder: '—',
      value: value.isEmpty ? null : value,
      options: () => [
        if (allowEmpty) const FlowPickerOptionDto(value: '', label: '—'),
        for (final option in options)
          FlowPickerOptionDto(value: option.value, label: option.label),
        if (value.isNotEmpty && !options.any((o) => o.value == value))
          FlowPickerOptionDto(value: value, label: value),
      ],
      onChanged: onChanged,
    ),
  );
}

/// A quiet hint line under a field, as the web inspector prints them.
class AutomationEditorHint extends StatelessWidget {
  const AutomationEditorHint({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s2),
    child: Text(
      text,
      style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
    ),
  );
}

/// Which paper an action touches: the one that triggered the run, or
/// the one this workflow created.
class AutomationTargetPicker extends StatelessWidget {
  const AutomationTargetPicker({
    super.key,
    required this.strings,
    required this.node,
    required this.onPatch,
  });

  final Strings strings;
  final AutomationNodeEditorDto node;
  final ValueChanged<AutomationConfigPatch> onPatch;

  @override
  Widget build(BuildContext context) => AutomationEditorPicker(
    label: strings('automationCanvasTarget'),
    value: node.config.target.isEmpty ? 'trigger_paper' : node.config.target,
    options: [
      AutomationEditorOptionDto(
        value: 'trigger_paper',
        label: strings('automationCanvasTriggerPaper'),
      ),
      AutomationEditorOptionDto(
        value: 'created_paper',
        label: strings('automationCanvasCreatedPaper'),
      ),
    ],
    onChanged: (value) => onPatch(AutomationConfigPatch(target: value)),
  );
}
