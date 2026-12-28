import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/text_styles.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

/// One option in a [FlowPicker] sheet.
class FlowPickerOptionDto {
  const FlowPickerOptionDto({required this.value, required this.label});

  final String value;
  final String label;

  @override
  bool operator ==(Object other) =>
      other is FlowPickerOptionDto &&
      other.value == value &&
      other.label == label;

  @override
  int get hashCode => Object.hash(value, label);
}

/// The sheet a [FlowPicker] opens: every option, the current one marked.
class FlowPickerSheet extends StatelessWidget {
  const FlowPickerSheet({
    super.key,
    required this.options,
    required this.selectedValue,
  });

  final List<FlowPickerOptionDto> options;
  final String? selectedValue;

  @override
  Widget build(BuildContext context) => SafeArea(
    child: ListView(
      shrinkWrap: true,
      children: [
        for (final option in options)
          ListTile(
            title: Text(option.label, style: flowText(Tk.tSm)),
            selected: option.value == selectedValue,
            onTap: () => Navigator.of(context).pop(option.value),
          ),
      ],
    ),
  );
}

/// A select field like the web `<select>`: tap to pick one option from a sheet.
class FlowPicker extends StatelessWidget {
  const FlowPicker({
    super.key,
    required this.label,
    required this.placeholder,
    required this.value,
    required this.options,
    required this.onChanged,
    this.onBeforeOpen,
  });

  /// Lets the form fetch its options first when the list is still empty.
  final Future<void> Function()? onBeforeOpen;
  final String label;
  final String placeholder;
  final String? value;
  final List<FlowPickerOptionDto> Function() options;
  final ValueChanged<String> onChanged;

  /// What the closed picker prints: the chosen option's label, or the
  /// placeholder when nothing (or nothing known) is chosen.
  String get selectedLabel {
    if (value == null) return placeholder;
    for (final option in options()) {
      if (option.value == value) return option.label;
    }
    return placeholder;
  }

  Future<void> _open(BuildContext context) async {
    if (options().isEmpty) await onBeforeOpen?.call();
    if (!context.mounted) return;
    final picked = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: Palette.surface,
      builder: (_) => FlowPickerSheet(options: options(), selectedValue: value),
    );
    if (picked != null) onChanged(picked);
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s2),
        InkWell(
          borderRadius: BorderRadius.circular(Tk.rMd),
          onTap: () => _open(context),
          child: Container(
            constraints: const BoxConstraints(minHeight: Tk.control),
            padding: const EdgeInsets.symmetric(horizontal: Tk.s3),
            decoration: BoxDecoration(
              color: Palette.surface,
              borderRadius: BorderRadius.circular(Tk.rMd),
              border: Border.all(color: Palette.borderStrong),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    selectedLabel,
                    style: flowText(
                      Tk.tSm,
                      color: value == null ? Palette.subtle : Palette.text,
                    ),
                  ),
                ),
                Icon(LucideIcons.chevronDown, size: 16, color: Palette.subtle),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
