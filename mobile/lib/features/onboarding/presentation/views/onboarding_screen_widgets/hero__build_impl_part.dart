part of '../onboarding_screen.dart';

extension _HeroParts1 on _Hero {
  Widget _buildImpl(BuildContext context) {
    final trio = [
      for (var i = 0; i < 3; i++) _chips[(step + i) % _chips.length],
    ];
    return ExcludeSemantics(
      child: SizedBox(
        key: const ValueKey('onboarding-hero'),
        height: size + Tk.s6,
        child: Stack(
          alignment: Alignment.center,
          clipBehavior: Clip.none,
          children: [
            FlowLoading(size: size),
            _chip(
              context,
              trio[0],
              phase: 0,
              start: 0,
              top: Tk.s2,
              icon: stepIcon,
            ),
            _chip(context, trio[1], phase: 0.45, end: 0, top: size * 0.42),
            _chip(context, trio[2], phase: 0.8, start: Tk.s2, bottom: 0),
          ],
        ),
      ),
    );
  }
}
