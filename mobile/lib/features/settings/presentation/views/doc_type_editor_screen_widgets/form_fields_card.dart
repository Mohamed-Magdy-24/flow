import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/form_field_editor.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';

/// The form fields a paper of this type asks for.
class FormFieldsCard extends StatelessWidget {
  const FormFieldsCard({
    super.key,
    required this.strings,
    required this.draft,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings('docadmin.fields'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        if (draft.fields.isEmpty)
          Padding(
            padding: const EdgeInsets.only(top: Tk.s2),
            child: Text(
              strings('docadmin.noFields'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
            ),
          ),
        for (var i = 0; i < draft.fields.length; i++)
          FormFieldEditor(
            strings: strings,
            draft: draft,
            index: i,
            onChanged: onChanged,
          ),
        const SizedBox(height: Tk.s3),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: TextButton(
            onPressed: draft.fields.length >= 30
                ? null
                : () {
                    draft.fields.add(
                      DocTypeFieldDraft(const PayloadDto.empty()),
                    );
                    onChanged();
                  },
            child: Text(strings('docadmin.addField')),
          ),
        ),
      ],
    ),
  );
}
