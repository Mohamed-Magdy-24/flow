part of '../document_sections.dart';

class _DetailRow extends StatelessWidget {
  const _DetailRow(this.label, this.value);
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
