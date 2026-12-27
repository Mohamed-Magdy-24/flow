import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';

/// A labelled person dropdown in the delegation sheet.
class DelegationPersonPicker<T> extends StatelessWidget {
  const DelegationPersonPicker({
    super.key,
    required this.label,
    required this.value,
    required this.items,
    required this.onChanged,
    this.hint,
  });

  final String label;
  final T? value;
  final List<DropdownMenuItem<T>> items;
  final ValueChanged<T?> onChanged;
  final Widget? hint;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s2),
        DropdownButton<T>(
          isExpanded: true,
          value: value,
          hint: hint,
          items: items,
          onChanged: onChanged,
        ),
      ],
    );
  }
}

/// The dropdown entries for [people], by id and printed name.
List<DropdownMenuItem<String>> delegationPersonItems(
  List<DelegationPersonDto> people,
) => [
  for (final person in people)
    DropdownMenuItem(value: person.id, child: Text(person.name)),
];
