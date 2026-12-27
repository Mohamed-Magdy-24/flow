import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// One labelled fact inside a document card.
class DocumentDetailRow extends StatelessWidget {
  const DocumentDetailRow(this.label, this.value, {super.key});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: Tk.s1),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 120,
          child: Text(label, style: flowText(Tk.tSm, color: Palette.muted)),
        ),
        Expanded(child: Text(value, style: flowText(Tk.tSm, height: 1.5))),
      ],
    ),
  );
}
