import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// One labelled dropdown of the new-document form.
class NewDocumentDropdown extends StatelessWidget {
  const NewDocumentDropdown({
    super.key,
    required this.label,
    required this.value,
    required this.items,
    required this.onChanged,
  });

  final String label;
  final String? value;
  final List<DropdownMenuItem<String>> items;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        label,
        style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
      ),
      const SizedBox(height: Tk.s2),
      DropdownButtonFormField<String>(
        initialValue: value,
        isExpanded: true,
        items: items,
        onChanged: onChanged,
        style: flowText(Tk.tSm),
        decoration: InputDecoration(
          isDense: true,
          filled: true,
          fillColor: Palette.surface,
          constraints: const BoxConstraints(minHeight: Tk.control),
          contentPadding: const EdgeInsets.symmetric(
            horizontal: Tk.s3,
            vertical: 13,
          ),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(Tk.rMd),
            borderSide: BorderSide(color: Palette.borderStrong),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(Tk.rMd),
            borderSide: BorderSide(color: Palette.borderStrong),
          ),
        ),
      ),
    ],
  );
}
