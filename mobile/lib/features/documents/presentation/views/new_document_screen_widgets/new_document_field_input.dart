import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_date_field.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_dropdown.dart';

/// One field of the chosen type: a dropdown, a date, or text, with
/// its refusal under it.
class NewDocumentFieldInput extends StatelessWidget {
  const NewDocumentFieldInput({
    super.key,
    required this.field,
    required this.isLast,
    required this.label,
    required this.controller,
    required this.errorText,
    required this.t,
    required this.onChanged,
  });

  final NewDocumentFieldDto field;
  final bool isLast;
  final String label;
  final TextEditingController controller;
  final String? errorText;
  final Strings t;

  /// Called after the value changes, so the form can clear the
  /// field's refusal and autosave.
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    final input = NewDocumentFieldControl(
      field: field,
      isLast: isLast,
      label: label,
      controller: controller,
      errorText: errorText,
      t: t,
      onChanged: onChanged,
    );
    if (errorText == null ||
        (field.type != NewDocumentFieldType.select &&
            field.type != NewDocumentFieldType.date)) {
      return input;
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        input,
        NewDocumentFieldRefusal(message: errorText!),
      ],
    );
  }
}

/// The control itself: a dropdown, a date, or text, chosen by the
/// field's type.
class NewDocumentFieldControl extends StatelessWidget {
  const NewDocumentFieldControl({
    super.key,
    required this.field,
    required this.isLast,
    required this.label,
    required this.controller,
    required this.errorText,
    required this.t,
    required this.onChanged,
  });

  final NewDocumentFieldDto field;
  final bool isLast;
  final String label;
  final TextEditingController controller;
  final String? errorText;
  final Strings t;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => switch (field.type) {
    NewDocumentFieldType.select => NewDocumentDropdown(
      label: label,
      value: controller.text.isEmpty ? null : controller.text,
      items: [
        for (final option in field.options)
          DropdownMenuItem(
            value: option,
            child: Text(field.optionLabel(option, t)),
          ),
      ],
      onChanged: (value) {
        controller.text = value ?? '';
        onChanged();
      },
    ),
    NewDocumentFieldType.date => NewDocumentDateField(
      label: label,
      controller: controller,
    ),
    _ => FlowField(
      label: label,
      required: field.required,
      optional: !field.required,
      controller: controller,
      rtlAware: field.type != NewDocumentFieldType.number,
      maxLines: field.type == NewDocumentFieldType.longtext ? 4 : 1,
      // Next walks the form from the keyboard; the last field
      // offers Done instead of a Next to nowhere.
      textInputAction: field.type == NewDocumentFieldType.longtext
          ? TextInputAction.newline
          : isLast
          ? TextInputAction.done
          : TextInputAction.next,
      errorText: errorText,
      onChanged: (_) => onChanged(),
      keyboard: field.type == NewDocumentFieldType.number
          ? const TextInputType.numberWithOptions(decimal: true)
          : (field.type == NewDocumentFieldType.longtext
                ? TextInputType.multiline
                : null),
    ),
  };
}

/// The field's refusal, under a dropdown or a date.
class NewDocumentFieldRefusal extends StatelessWidget {
  const NewDocumentFieldRefusal({super.key, required this.message});

  final String message;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s2),
    child: Text(message, style: flowText(Tk.tXs, color: Palette.danger)),
  );
}
