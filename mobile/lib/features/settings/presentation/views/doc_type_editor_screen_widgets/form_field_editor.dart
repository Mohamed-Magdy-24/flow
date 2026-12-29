import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_controls.dart';

/// One form field: key, both labels, kind, required, and select options.
class FormFieldEditor extends StatelessWidget {
  const FormFieldEditor({
    super.key,
    required this.strings,
    required this.draft,
    required this.index,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final int index;
  final VoidCallback onChanged;

  DocTypeFieldDraft get field => draft.fields[index];

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3),
    child: Container(
      padding: const EdgeInsets.all(Tk.s3),
      decoration: BoxDecoration(
        border: Border.all(color: Palette.border),
        borderRadius: BorderRadius.circular(Tk.rMd),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          FormFieldHeaderRow(
            strings: strings,
            draft: draft,
            index: index,
            onChanged: onChanged,
          ),
          const SizedBox(height: Tk.s2),
          FlowField(
            label: strings('docadmin.labelEn'),
            optional: true,
            controller: field.labelEn,
            onChanged: (_) => onChanged(),
          ),
          const SizedBox(height: Tk.s2),
          FlowField(
            label: strings('docadmin.labelAr'),
            optional: true,
            controller: field.labelAr,
            rtlAware: true,
            onChanged: (_) => onChanged(),
          ),
          FormFieldKindControls(
            strings: strings,
            field: field,
            onChanged: onChanged,
          ),
        ],
      ),
    ),
  );
}

/// A field's key box with its move and remove actions.
class FormFieldHeaderRow extends StatelessWidget {
  const FormFieldHeaderRow({
    super.key,
    required this.strings,
    required this.draft,
    required this.index,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final int index;
  final VoidCallback onChanged;

  DocTypeFieldDraft get field => draft.fields[index];

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: FlowField(
          label: strings('docadmin.fieldKey'),
          required: true,
          controller: field.key,
          onChanged: (_) => onChanged(),
        ),
      ),
      EditorRowActions(
        strings: strings,
        onMoveUp: () {
          draft.moveField(index, -1);
          onChanged();
        },
        onMoveDown: () {
          draft.moveField(index, 1);
          onChanged();
        },
        onRemove: () {
          draft.fields.removeAt(index);
          onChanged();
        },
      ),
    ],
  );
}

/// A field's kind, whether it is required, and its select options.
class FormFieldKindControls extends StatelessWidget {
  const FormFieldKindControls({
    super.key,
    required this.strings,
    required this.field,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeFieldDraft field;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      EditorDropdown(
        label: strings('docadmin.fieldType'),
        value: field.kind.wire,
        options: [
          for (final kind in DocTypeFieldKind.values)
            EditorOptionDto(kind.wire, strings(kind.labelKey)),
        ],
        onPick: (picked) {
          field.kind = DocTypeFieldKind.fromWire(picked);
          onChanged();
        },
      ),
      DocTypeSwitchTile(
        label: strings('docadmin.required'),
        value: field.required,
        onChanged: (value) {
          field.required = value;
          onChanged();
        },
      ),
      if (field.kind == DocTypeFieldKind.select)
        FlowField(
          label: strings('docadmin.options'),
          optional: true,
          controller: field.options,
          onChanged: (_) => onChanged(),
        ),
    ],
  );
}
