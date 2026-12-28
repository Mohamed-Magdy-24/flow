import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_controls.dart';

/// Which of the matrix's four lists a control edits.
enum CycleMatrixList { viewRoles, editRoles, viewPeople, editPeople }

/// The stage permission matrix: beyond the holder, who may view this
/// stage's papers and who may edit them here. Editing never approves.
class CycleStagePermissionsFields extends StatelessWidget {
  const CycleStagePermissionsFields({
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

  List<String> _list(CycleStagePermissionsDto matrix, CycleMatrixList which) =>
      switch (which) {
        CycleMatrixList.viewRoles => matrix.viewRoleCodes,
        CycleMatrixList.editRoles => matrix.editRoleCodes,
        CycleMatrixList.viewPeople => matrix.viewUserIds,
        CycleMatrixList.editPeople => matrix.editUserIds,
      };

  void _toggle(CycleMatrixList which, String value, bool on) => onEdit((node) {
    final list = _list(node.stagePermissions, which);
    if (on) {
      if (!list.contains(value)) list.add(value);
    } else {
      list.remove(value);
    }
    node.touch('stagePermissions');
  });

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Padding(
        padding: const EdgeInsets.only(top: Tk.s4),
        child: Text(
          strings('canvas.stagePermissions'),
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
      ),
      Text(
        strings('canvas.stagePermissionsHint'),
        style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
      ),
      CycleMatrixRoleGrid(
        strings: strings,
        label: strings('canvas.stageViewRoles'),
        roles: options.roles,
        selected: node.stagePermissions.viewRoleCodes,
        onToggle: (role, on) => _toggle(CycleMatrixList.viewRoles, role, on),
      ),
      CycleMatrixRoleGrid(
        strings: strings,
        label: strings('canvas.stageEditRoles'),
        roles: options.roles,
        selected: node.stagePermissions.editRoleCodes,
        onToggle: (role, on) => _toggle(CycleMatrixList.editRoles, role, on),
      ),
      CycleMatrixPeopleList(
        strings: strings,
        label: strings('canvas.stageViewPeople'),
        options: options,
        selected: node.stagePermissions.viewUserIds,
        onAdd: (id) => _toggle(CycleMatrixList.viewPeople, id, true),
        onRemove: (id) => _toggle(CycleMatrixList.viewPeople, id, false),
      ),
      CycleMatrixPeopleList(
        strings: strings,
        label: strings('canvas.stageEditPeople'),
        options: options,
        selected: node.stagePermissions.editUserIds,
        onAdd: (id) => _toggle(CycleMatrixList.editPeople, id, true),
        onRemove: (id) => _toggle(CycleMatrixList.editPeople, id, false),
      ),
    ],
  );
}

/// One role list of the matrix, ticked role by role; a granted role
/// the catalogue no longer offers stays ticked and removable.
class CycleMatrixRoleGrid extends StatelessWidget {
  const CycleMatrixRoleGrid({
    super.key,
    required this.strings,
    required this.label,
    required this.roles,
    required this.selected,
    required this.onToggle,
  });

  final Strings strings;
  final String label;
  final List<String> roles;
  final List<String> selected;
  final void Function(String role, bool on) onToggle;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Padding(
        padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s1),
        child: Text(
          label,
          style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted),
        ),
      ),
      Wrap(
        spacing: Tk.s2,
        runSpacing: Tk.s1,
        children: [
          for (final role in [
            ...selected.where((role) => !roles.contains(role)),
            ...roles,
          ])
            FilterChip(
              label: Text(strings('roles.$role')),
              selected: selected.contains(role),
              onSelected: (on) => onToggle(role, on),
            ),
        ],
      ),
    ],
  );
}

/// One people list: pick a person to grant, cross to take it back.
class CycleMatrixPeopleList extends StatelessWidget {
  const CycleMatrixPeopleList({
    super.key,
    required this.strings,
    required this.label,
    required this.options,
    required this.selected,
    required this.onAdd,
    required this.onRemove,
  });

  final Strings strings;
  final String label;
  final CycleEditorOptionsDto options;
  final List<String> selected;
  final ValueChanged<String> onAdd;
  final ValueChanged<String> onRemove;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      EditorDropdown(
        label: label,
        value: '',
        options: [
          EditorOptionDto('', strings('canvas.choosePerson')),
          for (final person in options.people)
            if (!selected.contains(person.id))
              EditorOptionDto(person.id, person.fullName),
        ],
        onPick: (picked) {
          if (picked.isNotEmpty) onAdd(picked);
        },
      ),
      if (selected.isEmpty)
        Text(
          strings('canvas.stagePermissionsNone'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
      Wrap(
        spacing: Tk.s2,
        runSpacing: Tk.s1,
        children: [
          for (final id in selected)
            Chip(
              label: Text(options.personName(id)),
              deleteIcon: const Icon(LucideIcons.x, size: 14),
              onDeleted: () => onRemove(id),
            ),
        ],
      ),
    ],
  );
}
