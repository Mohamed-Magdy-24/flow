import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';

/// A labelled dropdown in the editor: the label over the choice, full width.
class EditorDropdown extends StatelessWidget {
  const EditorDropdown({
    super.key,
    required this.label,
    required this.value,
    required this.options,
    required this.onPick,
  });

  final String label;
  final String value;
  final List<EditorOptionDto> options;
  final ValueChanged<String> onPick;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(label, style: flowText(Tk.tXs, color: Palette.muted)),
      DropdownButton<String>(
        isExpanded: true,
        value: value,
        items: [
          for (final option in options)
            DropdownMenuItem(
              value: option.value,
              child: Text(
                option.label,
                style: flowText(Tk.tSm),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
        ],
        onChanged: (picked) => onPick(picked!),
      ),
    ],
  );
}

/// One on/off row in the editor, edge to edge inside its card.
class DocTypeSwitchTile extends StatelessWidget {
  const DocTypeSwitchTile({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
  });

  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) => Material(
    type: MaterialType.transparency,
    child: SwitchListTile(
      contentPadding: EdgeInsets.zero,
      title: Text(label, style: flowText(Tk.tSm)),
      value: value,
      onChanged: onChanged,
    ),
  );
}

/// A field label with its hint under it, as the identity card prints them.
class EditorFieldLabel extends StatelessWidget {
  const EditorFieldLabel({super.key, required this.label, this.hint});

  final String label;
  final String? hint;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
        if (hint != null)
          Text(
            hint!,
            style: flowText(Tk.tXs, color: Palette.subtle, height: 1.4),
          ),
      ],
    ),
  );
}

/// Move-up, move-down and remove for one editor row.
class EditorRowActions extends StatelessWidget {
  const EditorRowActions({
    super.key,
    required this.strings,
    required this.onMoveUp,
    required this.onMoveDown,
    required this.onRemove,
  });

  final Strings strings;
  final VoidCallback onMoveUp;
  final VoidCallback onMoveDown;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      RoundIconButton(
        icon: LucideIcons.arrowUp,
        tooltip: strings('docadmin.up'),
        onPressed: onMoveUp,
      ),
      RoundIconButton(
        icon: LucideIcons.arrowDown,
        tooltip: strings('docadmin.down'),
        onPressed: onMoveDown,
      ),
      RoundIconButton(
        icon: LucideIcons.trash2,
        tooltip: strings('docadmin.remove'),
        onPressed: onRemove,
      ),
    ],
  );
}

/// The identity switches: enabled, amount, signature, self-payment.
class DocTypeIdentitySwitches extends StatelessWidget {
  const DocTypeIdentitySwitches({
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
    children: [
      DocTypeSwitchTile(
        label: strings('docadmin.enabled'),
        value: draft.enabled,
        onChanged: (value) {
          draft.enabled = value;
          onChanged();
        },
      ),
      DocTypeSwitchTile(
        label: strings('docadmin.amountRequired'),
        value: draft.amountRequired,
        onChanged: (value) {
          draft.amountRequired = value;
          onChanged();
        },
      ),
      DocTypeSwitchTile(
        label: strings('docadmin.requiresSignature'),
        value: draft.requiresSignature,
        onChanged: (value) {
          draft.requiresSignature = value;
          onChanged();
        },
      ),
      DocTypeSwitchTile(
        label: strings('docadmin.allowSelfPayment'),
        value: draft.allowSelfPayment,
        onChanged: (value) {
          draft.allowSelfPayment = value;
          onChanged();
        },
      ),
    ],
  );
}
