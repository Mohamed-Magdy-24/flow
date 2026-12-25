part of '../document_screen.dart';

class _HeaderStrip extends StatelessWidget {
  const _HeaderStrip({required this.step, required this.total});
  final int step;
  final int total;
  @override
  Widget build(BuildContext context) => Row(
    children: [
      for (var i = 1; i <= total; i++) ...[
        if (i > 1) const SizedBox(width: 3),
        Expanded(
          // The segment the paper stands on rises and fills; when it moves, the strip travels.
          child: AnimatedContainer(
            duration: Tk.dSlow,
            curve: Curves.easeOutBack,
            height: i == step ? 6 : 4,
            decoration: BoxDecoration(
              color: i == step
                  ? Palette.accent
                  : i < step
                  ? Tk.tint(Palette.accent, 0.45)
                  : Palette.surfaceMuted,
              borderRadius: BorderRadius.circular(Tk.rXs),
            ),
          ),
        ),
      ],
    ],
  );
}
