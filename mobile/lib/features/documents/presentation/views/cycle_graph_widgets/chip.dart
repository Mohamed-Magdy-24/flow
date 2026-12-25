part of '../cycle_graph.dart';

class _Chip extends StatelessWidget {
  const _Chip({this.icon, required this.label});
  final IconData? icon;
  final String label;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 4),
    decoration: BoxDecoration(
      border: Border.all(color: Palette.rule),
      borderRadius: BorderRadius.circular(Tk.rXs),
    ),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (icon != null) ...[
          Icon(icon, size: 11, color: Palette.muted),
          const SizedBox(width: 3),
        ],
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: flowText(10, color: Palette.muted),
          ),
        ),
      ],
    ),
  );
}
