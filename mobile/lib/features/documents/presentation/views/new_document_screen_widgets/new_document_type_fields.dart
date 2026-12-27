import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/new_document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_autosaved_notice.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_field_input.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_save_buttons.dart';

/// The chosen type's own fields, its attachment requirement, the
/// autosaved note, a whole-form refusal and the save buttons.
class NewDocumentTypeFields extends StatelessWidget {
  const NewDocumentTypeFields({
    super.key,
    required this.t,
    required this.type,
    required this.state,
    required this.autosaved,
    required this.controllerFor,
    required this.keyFor,
    required this.errorFor,
    required this.labelFor,
    required this.onFieldChanged,
    required this.onSave,
  });

  final Strings t;
  final DocumentTypeDto type;
  final NewDocumentState state;
  final bool autosaved;
  final TextEditingController Function(String key) controllerFor;
  final GlobalKey Function(String key) keyFor;
  final String? Function(String key) errorFor;
  final String Function(NewDocumentFieldDto field) labelFor;
  final void Function(NewDocumentFieldDto field) onFieldChanged;
  final void Function(bool submit) onSave;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      for (final (index, field) in type.fields.indexed) ...[
        const SizedBox(height: Tk.s4),
        NewDocumentFieldInput(
          key: keyFor(field.key),
          field: field,
          isLast: index == type.fields.length - 1,
          label: labelFor(field),
          controller: controllerFor(field.key),
          errorText: errorFor(field.key),
          t: t,
          onChanged: () => onFieldChanged(field),
        ),
      ],
      if (type.minAttachments > 0)
        Padding(
          padding: const EdgeInsets.only(top: Tk.s4),
          child: Text(
            t('needsAttach').replaceAll('{count}', '${type.minAttachments}'),
            style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
          ),
        ),
      if (autosaved) NewDocumentAutosavedNotice(t: t),
      // A refusal that names its fields is already shown under each
      // one; the sentence at the bottom is for the rest.
      if (state.errorKey != null && state.fieldErrors.isEmpty)
        Padding(
          padding: const EdgeInsets.only(top: Tk.s4),
          child: Text(
            t(state.errorKey!),
            style: flowText(Tk.tSm, color: Palette.danger),
          ),
        ),
      const SizedBox(height: Tk.s5),
      NewDocumentSaveButtons(busy: state.busy, t: t, onSave: onSave),
    ],
  );
}
