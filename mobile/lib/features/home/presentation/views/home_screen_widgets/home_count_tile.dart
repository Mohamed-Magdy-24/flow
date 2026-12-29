import 'package:flow_mobile/core/theme/theme.dart';
import 'package:material_ui/material_ui.dart';

/// One count tile; the number is omitted while it is unknown.
class HomeCountTile extends StatelessWidget {
  const HomeCountTile({
    super.key,
    required this.label,
    required this.value,
    required this.onTap,
    this.highlight = false,
  });
  final String label;
  final int? value;
  final VoidCallback onTap;
  final bool highlight;
  @override
  Widget build(BuildContext context) {
    final value = this.value;
    return Semantics(
      button: true,
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(Tk.s3),
          decoration: BoxDecoration(
            color: highlight ? Palette.accentSoft : Palette.surface,
            borderRadius: BorderRadius.circular(Tk.rLg),
            border: Border.all(
              color: highlight ? Palette.accentLine : Palette.rule,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label.toUpperCase(),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: flowText(
                  10,
                  w: FontWeight.w700,
                  color: Palette.subtle,
                  height: 1.3,
                  letter: Tk.trackLabel,
                ),
              ),
              if (value != null) const SizedBox(height: Tk.s2),
              if (value != null)
                Text(
                  '$value',
                  textDirection: TextDirection.ltr,
                  style: flowText(
                    Tk.t2xl,
                    w: FontWeight.w700,
                    color: Palette.text,
                    letter: -0.03,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
