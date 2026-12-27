import 'package:flow_mobile/core/theme/theme.dart';
import 'package:material_ui/material_ui.dart';

/// The number beside a drawer item, capped so the row never stretches.
class CountBadge extends StatelessWidget {
  const CountBadge(this.count, {super.key});

  final int count;

  @override
  Widget build(BuildContext context) => Container(
    constraints: const BoxConstraints(minWidth: 20),
    height: 20,
    padding: const EdgeInsets.symmetric(horizontal: 6),
    alignment: Alignment.center,
    decoration: BoxDecoration(
      color: Palette.danger,
      borderRadius: BorderRadius.circular(Tk.rPill),
    ),
    child: Text(
      count > 99 ? '99+' : '$count',
      textDirection: TextDirection.ltr,
      style: flowText(11, w: FontWeight.w600, color: Tk.white),
    ),
  );
}
