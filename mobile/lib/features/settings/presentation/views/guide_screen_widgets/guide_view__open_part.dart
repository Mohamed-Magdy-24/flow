part of '../guide_screen.dart';

extension _GuideViewParts1 on _GuideView {
  void _open(BuildContext context, String? target, PayloadDto me) {
    final screen = guideTargetScreen(target, me);
    if (screen != null) {
      context.pushNamed(FlowRoute.guideTarget.name, extra: screen);
    }
  }
}
