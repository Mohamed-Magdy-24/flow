import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_controls.dart';

/// What an approval stage does: its action, where a return goes,
/// whether it needs a signature, and how many approvers it needs —
/// the web inspector's approval fields. A stage given to one named
/// person is one seat, so its quorum stays at one.
class CycleApprovalFields extends StatelessWidget {
  const CycleApprovalFields({
    super.key,
    required this.strings,
    required this.node,
    required this.quorumController,
    required this.onEdit,
  });

  final Strings strings;
  final CycleEditorNodeDto node;
  final TextEditingController quorumController;
  final void Function(void Function(CycleEditorNodeDto)) onEdit;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      EditorDropdown(
        label: strings('canvas.action'),
        value: DocTypeStepAction.fromWire(node.actionKind).wire,
        options: [
          for (final action in DocTypeStepAction.values)
            EditorOptionDto(action.wire, strings(action.labelKey)),
        ],
        onPick: (picked) => onEdit((node) {
          node.actionKind = picked;
          node.touch('actionKind');
        }),
      ),
      EditorDropdown(
        label: strings('canvas.returnTo'),
        value: DocTypeStepReturn.fromWire(node.returnTo).wire,
        options: [
          for (final target in DocTypeStepReturn.values)
            EditorOptionDto(target.wire, strings(target.labelKey)),
        ],
        onPick: (picked) => onEdit((node) {
          node.returnTo = picked;
          node.touch('returnTo');
        }),
      ),
      DocTypeSwitchTile(
        label: strings('docadmin.stageSignature'),
        value: node.requiresSignature,
        onChanged: (value) => onEdit((node) {
          node.requiresSignature = value;
          node.touch('requiresSignature');
        }),
      ),
      FlowField(
        label: strings('canvas.quorum'),
        optional: true,
        controller: quorumController,
        hint: node.ownerIsPerson
            ? strings('canvas.quorumPerson')
            : strings('canvas.quorumHint'),
        keyboard: TextInputType.number,
        onChanged: (text) => onEdit((node) {
          node.approvalQuorum = (int.tryParse(text.trim()) ?? 1).clamp(1, 20);
          node.touch('approvalQuorum');
        }),
      ),
    ],
  );
}

/// The papers this stage raises when it is approved: each one's type,
/// and whether this paper may close before it. Rows with no type are
/// dropped on save, as the engine reads them.
class CycleSpawnFields extends StatelessWidget {
  const CycleSpawnFields({
    super.key,
    required this.strings,
    required this.node,
    required this.options,
    required this.onEdit,
  });

  final Strings strings;
  final CycleEditorNodeDto node;
  final CycleEditorOptionsDto options;
  final void Function(void Function(CycleEditorNodeDto)) onEdit;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Padding(
        padding: const EdgeInsets.only(top: Tk.s4, bottom: Tk.s1),
        child: Text(
          strings('canvas.spawns'),
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
      ),
      for (final (index, spawn) in node.spawns.indexed)
        CycleSpawnRow(
          strings: strings,
          spawn: spawn,
          options: options,
          onType: (picked) => onEdit((node) {
            node.spawns[index].typeCode = picked;
            node.touch('spawns');
          }),
          onRequired: (value) => onEdit((node) {
            node.spawns[index].required = value;
            node.touch('spawns');
          }),
          onRemove: () => onEdit((node) {
            node.spawns.removeAt(index);
            node.touch('spawns');
          }),
        ),
      OutlinedButton.icon(
        onPressed: () => onEdit((node) {
          node.spawns.add(CycleSpawnDto(typeCode: '', required: true));
          node.touch('spawns');
        }),
        icon: const Icon(LucideIcons.plus, size: 16),
        label: Text(strings('canvas.addSpawn')),
      ),
    ],
  );
}

/// One raised paper: its type, whether it is required, and removal.
class CycleSpawnRow extends StatelessWidget {
  const CycleSpawnRow({
    super.key,
    required this.strings,
    required this.spawn,
    required this.options,
    required this.onType,
    required this.onRequired,
    required this.onRemove,
  });

  final Strings strings;
  final CycleSpawnDto spawn;
  final CycleEditorOptionsDto options;
  final ValueChanged<String> onType;
  final ValueChanged<bool> onRequired;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Row(
        children: [
          Expanded(
            child: EditorDropdown(
              label: strings('canvas.spawnType'),
              value: spawn.typeCode,
              options: [
                EditorOptionDto('', strings('canvas.spawnNone')),
                for (final type in options.spawnTypes(spawn.typeCode))
                  EditorOptionDto(type.code, type.nameFor(strings.isAr)),
              ],
              onPick: onType,
            ),
          ),
          RoundIconButton(
            icon: LucideIcons.trash2,
            tooltip: strings('canvas.delete'),
            onPressed: onRemove,
          ),
        ],
      ),
      DocTypeSwitchTile(
        label: strings('canvas.spawnRequired'),
        value: spawn.required,
        onChanged: onRequired,
      ),
    ],
  );
}
