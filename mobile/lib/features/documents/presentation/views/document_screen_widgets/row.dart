part of '../document_screen.dart';

class _Row extends StatelessWidget {
  const _Row(this.label, this.value);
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
