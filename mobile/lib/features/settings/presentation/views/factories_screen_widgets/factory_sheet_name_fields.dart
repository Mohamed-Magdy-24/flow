import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The location's two names and its address.
class FactorySheetNameFields extends StatelessWidget {
  const FactorySheetNameFields({
    super.key,
    required this.strings,
    required this.nameEn,
    required this.nameAr,
    required this.address,
    required this.onNameChanged,
  });

  final Strings strings;
  final TextEditingController nameEn;
  final TextEditingController nameAr;
  final TextEditingController address;
  final VoidCallback onNameChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      FlowField(
        label: strings('settings.nameEn'),
        required: true,
        controller: nameEn,
        onChanged: (_) => onNameChanged(),
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('settings.nameAr'),
        required: true,
        controller: nameAr,
        rtlAware: true,
        onChanged: (_) => onNameChanged(),
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('address'),
        optional: true,
        controller: address,
        rtlAware: true,
      ),
    ],
  );
}
