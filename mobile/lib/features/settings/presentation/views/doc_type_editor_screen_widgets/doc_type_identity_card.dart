import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/creator_roles_grid.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_controls.dart';

/// The type's identity: code while creating, both names, the switches, the
/// attachment minimum, and who may create papers of this type.
class DocTypeIdentityCard extends StatelessWidget {
  const DocTypeIdentityCard({
    super.key,
    required this.strings,
    required this.draft,
    required this.creating,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final bool creating;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DocTypeNameFields(
          strings: strings,
          draft: draft,
          creating: creating,
          onChanged: onChanged,
        ),
        DocTypeIdentitySwitches(
          strings: strings,
          draft: draft,
          onChanged: onChanged,
        ),
        DocTypeMinAttachmentsField(
          strings: strings,
          draft: draft,
          onChanged: onChanged,
        ),
        EditorFieldLabel(
          label: strings('docadmin.creators'),
          hint: strings('docadmin.creatorsHint'),
        ),
        if (draft.creatorRoles.contains('standard_user'))
          Padding(
            padding: const EdgeInsets.only(top: Tk.s1),
            child: Text(
              strings('docadmin.standardCreatorHint'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.4),
            ),
          ),
        CreatorRolesGrid(strings: strings, draft: draft, onChanged: onChanged),
      ],
    ),
  );
}

/// Code while creating, and both names.
class DocTypeNameFields extends StatelessWidget {
  const DocTypeNameFields({
    super.key,
    required this.strings,
    required this.draft,
    required this.creating,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final bool creating;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      if (creating)
        FlowField(
          label: strings('docadmin.code'),
          required: true,
          controller: draft.code,
          hint: strings('docadmin.codeHint'),
          onChanged: (_) => onChanged(),
        ),
      FlowField(
        label: strings('docadmin.nameEn'),
        required: true,
        controller: draft.nameEn,
        onChanged: (_) => onChanged(),
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('docadmin.nameAr'),
        required: true,
        controller: draft.nameAr,
        rtlAware: true,
        onChanged: (_) => onChanged(),
      ),
    ],
  );
}

/// The attachment minimum, asked as a number between 0 and 20.
class DocTypeMinAttachmentsField extends StatelessWidget {
  const DocTypeMinAttachmentsField({
    super.key,
    required this.strings,
    required this.draft,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      // The web asks for this as a number between 0 and 20, so the phone
      // asks the same way: a slider with no visible value left the person
      // unable to read what they had set.
      FlowField(
        label: strings('docadmin.minAttachments'),
        optional: true,
        controller: draft.minAttachmentsText,
        keyboard: TextInputType.number,
        textAlign: strings.isAr ? TextAlign.right : TextAlign.left,
        onChanged: (value) {
          draft.minAttachments = (int.tryParse(value.trim()) ?? 0).clamp(0, 20);
          onChanged();
        },
      ),
      Padding(
        padding: const EdgeInsets.only(top: Tk.s1),
        child: Text(
          strings('docadmin.minAttachmentsHint'),
          style: flowText(Tk.tXs, color: Palette.muted, height: 1.4),
        ),
      ),
    ],
  );
}
