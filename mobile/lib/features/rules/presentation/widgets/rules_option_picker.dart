import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';

/// A labelled picker over reference options (people, locations,
/// departments, types, stages), in the app's own select style.
class RulesOptionPicker extends StatelessWidget {
  const RulesOptionPicker({
    super.key,
    required this.strings,
    required this.label,
    required this.value,
    required this.options,
    required this.onChanged,
  });

  final Strings strings;
  final String label;
  final String? value;
  final List<RuleOption> options;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) => FlowPicker(
    label: label,
    placeholder: strings('rules.choose'),
    value: value == null || value!.isEmpty ? null : value,
    options: () => [
      for (final option in options)
        FlowPickerOptionDto(
          value: option.id,
          label: option.label(strings.isAr),
        ),
    ],
    onChanged: onChanged,
  );
}

/// A labelled picker over a closed vocabulary of codes, each labelled
/// through its string key.
class RulesCodePicker extends StatelessWidget {
  const RulesCodePicker({
    super.key,
    required this.strings,
    required this.label,
    required this.value,
    required this.codes,
    required this.labelOf,
    required this.onChanged,
  });

  final Strings strings;
  final String label;
  final String? value;
  final List<String> codes;
  final String Function(String code) labelOf;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) => FlowPicker(
    label: label,
    placeholder: strings('rules.choose'),
    value: value == null || value!.isEmpty ? null : value,
    options: () => [
      for (final code in codes)
        FlowPickerOptionDto(value: code, label: labelOf(code)),
    ],
    onChanged: onChanged,
  );
}
