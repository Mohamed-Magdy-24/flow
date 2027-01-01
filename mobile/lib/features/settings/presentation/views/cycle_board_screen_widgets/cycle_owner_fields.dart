import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_controls.dart';

/// Who holds a card: a role, or one named person — the web inspector's
/// owner fields, with the same resolver derivation on every change.
/// A current holder the lists no longer offer stays selectable, so
/// opening the editor never silently reassigns the stage.
class CycleOwnerFields extends StatelessWidget {
  const CycleOwnerFields({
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
      EditorDropdown(
        label: strings('canvas.ownerKind'),
        value: node.ownerIsPerson ? 'person' : 'role',
        options: [
          EditorOptionDto('role', strings('canvas.ownerRole')),
          EditorOptionDto('person', strings('canvas.ownerPerson')),
        ],
        onPick: (picked) => onEdit(
          (node) => picked == 'person'
              ? node.setOwnerPerson(null, null)
              : node.setOwnerRole(
                  options.roles.isEmpty ? null : options.roles.first,
                ),
        ),
      ),
      if (node.ownerIsPerson)
        EditorDropdown(
          label: strings('canvas.ownerPerson'),
          value: node.ownerUserId ?? '',
          options: [
            EditorOptionDto('', strings('canvas.choosePerson')),
            if (node.ownerUserId != null &&
                !options.people.any((person) => person.id == node.ownerUserId))
              EditorOptionDto(
                node.ownerUserId!,
                node.ownerName ?? node.ownerUserId!,
              ),
            for (final person in options.people)
              EditorOptionDto(person.id, person.fullName),
          ],
          onPick: (picked) => onEdit(
            (node) => node.setOwnerPerson(
              picked.isEmpty ? null : picked,
              picked.isEmpty ? null : options.personName(picked),
            ),
          ),
        )
      else
        EditorDropdown(
          label: strings('canvas.ownerRole'),
          value: node.ownerRole ?? '',
          options: [
            EditorOptionDto('', strings('canvas.noOwner')),
            if (node.ownerRole != null &&
                !options.roles.contains(node.ownerRole))
              EditorOptionDto(
                node.ownerRole!,
                strings('roles.${node.ownerRole}'),
              ),
            for (final role in options.roles)
              EditorOptionDto(role, strings('roles.$role')),
          ],
          onPick: (picked) => onEdit(
            (node) => node.setOwnerRole(picked.isEmpty ? null : picked),
          ),
        ),
    ],
  );
}

/// The paper type a subflow stage invokes, and what waiting there
/// means. Nobody holds it; the linked paper decides the branch.
/// The start card names the paper it raises, picked from the types that exist - never a name typed
/// in, and never an empty list pretending to be a choice.
class CyclePaperFields extends StatelessWidget {
  const CyclePaperFields({
    super.key,
    required this.strings,
    required this.node,
    required this.options,
    required this.onEdit,
  });

  final Strings strings;
  final CycleEditorNodeDto node;
  final CycleEditorOptionsDto options;
  final void Function(void Function(CycleEditorNodeDto) edit) onEdit;

  @override
  Widget build(BuildContext context) {
    final papers = options.spawnTypes('');
    if (papers.isEmpty) {
      return Text(strings('canvas.noPapers'), style: Theme.of(context).textTheme.bodySmall);
    }
    return EditorDropdown(
      label: strings('canvas.paper'),
      value: node.paperTypeCode,
      options: [
        EditorOptionDto('', strings('canvas.choosePaper')),
        for (final type in papers) EditorOptionDto(type.code, '${type.code} · ${type.nameEn}'),
      ],
      onPick: (picked) => onEdit((node) {
        node.paperTypeCode = picked;
        node.touch('documentTypeCode');
      }),
    );
  }
}

class CycleSubflowFields extends StatelessWidget {
  const CycleSubflowFields({
    super.key,
    required this.strings,
    required this.board,
    required this.node,
    required this.options,
    required this.onEdit,
  });

  final Strings strings;
  final CycleBoardDto board;
  final CycleEditorNodeDto node;
  final CycleEditorOptionsDto options;
  final void Function(void Function(CycleEditorNodeDto)) onEdit;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      EditorDropdown(
        label: strings('canvas.subflowType'),
        value: node.subflowTypeCode,
        options: [
          EditorOptionDto('', strings('canvas.spawnNone')),
          for (final type in options.subflowTypes(
            board.docTypeCode,
            node.subflowTypeCode,
          ))
            EditorOptionDto(type.code, type.nameFor(strings.isAr)),
        ],
        onPick: (picked) => onEdit((node) {
          node.subflowTypeCode = picked;
          node.touch('subflowTypeCode');
          // The web names the card for the paper it invokes.
          final type = options.types
              .where((type) => type.code == picked)
              .firstOrNull;
          if (type != null) node.label = type.nameFor(strings.isAr);
        }),
      ),
      Padding(
        padding: const EdgeInsets.only(top: Tk.s1),
        child: Text(
          strings('canvas.subflowHint'),
          style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
        ),
      ),
    ],
  );
}
