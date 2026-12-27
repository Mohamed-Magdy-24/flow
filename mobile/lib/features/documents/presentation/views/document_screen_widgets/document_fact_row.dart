import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/theme/theme.dart';

class DocumentFactRow extends StatelessWidget {
  const DocumentFactRow(this.label, this.value, {super.key});
  final String label;
  final String value;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: Tk.s1),
    child: LayoutBuilder(
      builder: (context, box) => Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: (box.maxWidth * 0.38).clamp(72.0, 150.0),
            child: Text(label, style: flowText(Tk.tSm, color: Palette.muted)),
          ),
          const SizedBox(width: Tk.s2),
          Expanded(child: Text(value, style: flowText(Tk.tSm))),
        ],
      ),
    ),
  );
}
