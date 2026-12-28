import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/access_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';

/// The bottom-sheet frame every admin sheet shares: keyboard-aware padding,
/// one scroll view, a title, then the sheet's own fields.
class AdminSheetLayout extends StatelessWidget {
  const AdminSheetLayout({
    super.key,
    required this.title,
    required this.children,
  });

  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(
      Tk.s4,
      Tk.s4,
      Tk.s4,
      MediaQuery.of(context).viewInsets.bottom + Tk.s4,
    ),
    child: SingleChildScrollView(
      // Transparent Material so tick rows inside the sheet paint
      // their ink on it instead of under the sheet's own colour.
      child: Material(
        color: Tk.transparent,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: flowText(Tk.tLg, w: FontWeight.w600)),
            ...children,
          ],
        ),
      ),
    ),
  );
}

/// The cancel/save row at the foot of an admin sheet.
class AdminSheetActions extends StatelessWidget {
  const AdminSheetActions({
    super.key,
    required this.cancelLabel,
    required this.saveLabel,
    required this.onCancel,
    required this.onSave,
  });

  final String cancelLabel;
  final String saveLabel;
  final VoidCallback onCancel;

  /// Null disables saving, as an empty or invalid form requires.
  final VoidCallback? onSave;

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.spaceBetween,
    spacing: Tk.s2,
    runSpacing: Tk.s2,
    children: [
      TextButton(onPressed: onCancel, child: Text(cancelLabel)),
      FilledButton(onPressed: onSave, child: Text(saveLabel)),
    ],
  );
}

/// A labelled list of tickable rows: roles, factories, document types.
class AdminCheckList extends StatelessWidget {
  const AdminCheckList({
    super.key,
    this.label,
    required this.options,
    required this.selectedIds,
    required this.onToggle,
  });

  final String? label;
  final List<AccessCheckOptionDto> options;
  final Set<String> selectedIds;
  final void Function(String id, bool selected) onToggle;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      if (label != null)
        Text(
          label!,
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
      for (final option in options)
        CheckboxListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          title: Text(option.label, style: flowText(Tk.tSm)),
          value: selectedIds.contains(option.id),
          onChanged: (value) => onToggle(option.id, value == true),
        ),
    ],
  );
}

/// The department picker shared by the create-user and access sheets.
class DepartmentDropdown extends StatelessWidget {
  const DepartmentDropdown({
    super.key,
    required this.strings,
    required this.departments,
    required this.value,
    required this.onChanged,
  });

  final Strings strings;
  final List<SettingsDepartmentDto> departments;
  final String? value;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context) => DropdownButton<String?>(
    isExpanded: true,
    value: value,
    hint: Text(strings('settings.department')),
    items: [
      for (final department in departments)
        DropdownMenuItem(
          value: department.id,
          child: Text(department.nameFor(strings.isAr)),
        ),
    ],
    onChanged: onChanged,
  );
}
