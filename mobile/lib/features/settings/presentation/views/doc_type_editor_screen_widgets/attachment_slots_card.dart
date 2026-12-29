import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_controls.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';

/// The attachment slots a paper of this type must carry.
class AttachmentSlotsCard extends StatelessWidget {
  const AttachmentSlotsCard({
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
          strings('docadmin.slots'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        Padding(
          padding: const EdgeInsets.only(top: Tk.s2),
          child: Text(
            strings('docadmin.slotsHint'),
            style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
          ),
        ),
        if (draft.slots.isEmpty)
          Padding(
            padding: const EdgeInsets.only(top: Tk.s2),
            child: Text(
              strings('docadmin.noSlots'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
            ),
          ),
        for (var i = 0; i < draft.slots.length; i++)
          AttachmentSlotEditor(
            strings: strings,
            slot: draft.slots[i],
            onRemove: () {
              draft.slots.removeAt(i);
              onChanged();
            },
            onChanged: onChanged,
          ),
        const SizedBox(height: Tk.s3),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: TextButton(
            onPressed: draft.slots.length >= 20
                ? null
                : () {
                    draft.slots.add(
                      AttachmentSlotDraft.blank(draft.slots.length + 1),
                    );
                    onChanged();
                  },
            child: Text(strings('docadmin.addSlot')),
          ),
        ),
      ],
    ),
  );
}

/// One attachment slot: its key, both names, and whether it is required.
class AttachmentSlotEditor extends StatelessWidget {
  const AttachmentSlotEditor({
    super.key,
    required this.strings,
    required this.slot,
    required this.onRemove,
    required this.onChanged,
  });

  final Strings strings;
  final AttachmentSlotDraft slot;
  final VoidCallback onRemove;
  final VoidCallback onChanged;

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
          Row(
            children: [
              Expanded(
                child: FlowField(
                  label: strings('docadmin.slotKey'),
                  required: true,
                  controller: slot.key,
                ),
              ),
              RoundIconButton(
                icon: LucideIcons.trash2,
                tooltip: strings('docadmin.remove'),
                onPressed: onRemove,
              ),
            ],
          ),
          const SizedBox(height: Tk.s2),
          FlowField(
            label: strings('docadmin.labelEn'),
            required: true,
            controller: slot.nameEn,
          ),
          const SizedBox(height: Tk.s2),
          FlowField(
            label: strings('docadmin.labelAr'),
            required: true,
            controller: slot.nameAr,
            rtlAware: true,
          ),
          DocTypeSwitchTile(
            label: strings('docadmin.slotRequired'),
            value: slot.required,
            onChanged: (value) {
              slot.required = value;
              onChanged();
            },
          ),
        ],
      ),
    ),
  );
}
