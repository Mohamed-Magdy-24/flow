import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:material_ui/material_ui.dart';

/// Approval-queue shortcut; the count chip appears only once loaded.
class HomeQueueButton extends StatelessWidget {
  const HomeQueueButton({
    super.key,
    required this.count,
    required this.strings,
    required this.onTap,
  });

  final int? count;
  final Strings strings;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final count = this.count;
    return PageIn(
      child: Align(
        alignment: AlignmentDirectional.centerStart,
        child: FilledButton(
          onPressed: onTap,
          style: FilledButton.styleFrom(
            backgroundColor: Palette.accent,
            foregroundColor: Palette.accentInk,
            minimumSize: const Size(0, Tk.control),
            padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(Tk.rSm),
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                strings('home.queue'),
                style: flowText(
                  Tk.tSm,
                  w: FontWeight.w700,
                  color: Palette.accentInk,
                ),
              ),
              if (count != null) ...[
                const SizedBox(width: Tk.s2),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  decoration: BoxDecoration(
                    color: Tk.tint(Palette.accentInk, 0.22),
                    borderRadius: BorderRadius.circular(Tk.rXs),
                  ),
                  child: Text(
                    '$count',
                    textDirection: TextDirection.ltr,
                    style: flowText(
                      Tk.t2xs,
                      w: FontWeight.w700,
                      color: Palette.accentInk,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
