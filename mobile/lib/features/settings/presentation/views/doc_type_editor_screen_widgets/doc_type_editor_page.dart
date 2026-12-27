import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/approval_steps_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/attachment_slots_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/cycle_board_link_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_identity_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/form_fields_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/pdf_template_card.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';

/// The loaded editor page: title, identity, cycle, stages, slots, fields,
/// template, and the save button, in the order the web asks for them.
class DocTypeEditorPage extends StatelessWidget {
  const DocTypeEditorPage({
    super.key,
    required this.strings,
    required this.draft,
    required this.creating,
    required this.saving,
    required this.templateBusy,
    required this.templateFields,
    required this.templateOcr,
    required this.onChanged,
    required this.onSave,
    required this.onUploadTemplate,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final bool creating;
  final bool saving;
  final bool templateBusy;
  final List<TemplateFieldDto> templateFields;
  final bool templateOcr;
  final VoidCallback onChanged;
  final VoidCallback onSave;
  final VoidCallback onUploadTemplate;

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
    children: [
      Text(
        draft.titleFor(strings, creating: creating),
        style: flowText(
          Tk.tDisplay,
          w: FontWeight.w600,
          height: 1.15,
          letter: -0.68,
        ),
      ),
      const SizedBox(height: Tk.s4),
      DocTypeIdentityCard(
        strings: strings,
        draft: draft,
        creating: creating,
        onChanged: onChanged,
      ),
      if (!creating) ...[
        const SizedBox(height: Tk.s3),
        CycleBoardLinkCard(strings: strings, draft: draft),
      ],
      const SizedBox(height: Tk.s3),
      ApprovalStepsCard(
        strings: strings,
        draft: draft,
        creating: creating,
        onChanged: onChanged,
      ),
      const SizedBox(height: Tk.s3),
      AttachmentSlotsCard(strings: strings, draft: draft, onChanged: onChanged),
      const SizedBox(height: Tk.s3),
      FormFieldsCard(strings: strings, draft: draft, onChanged: onChanged),
      if (!creating) ...[
        const SizedBox(height: Tk.s3),
        PdfTemplateCard(
          strings: strings,
          busy: templateBusy,
          fields: templateFields,
          ocr: templateOcr,
          onUpload: onUploadTemplate,
        ),
      ],
      const SizedBox(height: Tk.s4),
      FilledButton(
        onPressed: draft.isValid(creating: creating) && !saving ? onSave : null,
        child: Text(strings(creating ? 'docadmin.create' : 'docadmin.save')),
      ),
    ],
  );
}
