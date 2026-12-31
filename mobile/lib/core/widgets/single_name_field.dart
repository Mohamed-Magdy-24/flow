import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// One name, written once.
///
/// He asked for it plainly: the person writes the name in Arabic or English as he likes, the two
/// separate name fields go, and the English name stays in the data for import without being a
/// field on a screen. The one typed name fills both controllers the data keeps, so every screen
/// reads the same name in either language and the import identity never drifts.
class SingleNameField extends StatelessWidget {
  const SingleNameField({
    super.key,
    required this.strings,
    required this.nameAr,
    required this.nameEn,
    required this.onChanged,
    this.required = true,
  });

  final Strings strings;

  /// The name shown and edited: the Arabic column, which holds whatever script was typed.
  final TextEditingController nameAr;

  /// The English column, kept for import and filled from the same one name.
  final TextEditingController nameEn;

  final VoidCallback onChanged;
  final bool required;

  @override
  Widget build(BuildContext context) => FlowField(
    label: strings('nameField'),
    required: required,
    controller: nameAr,
    rtlAware: true,
    onChanged: (value) {
      if (nameEn.text != value) nameEn.text = value;
      onChanged();
    },
  );
}
