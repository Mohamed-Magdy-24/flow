part of '../guide_screen.dart';

extension _GuideViewParts1 on _GuideView {
  void _open(BuildContext context, String? target, JsonMap me) {
    final screen = guideTargetScreen(target, me);
    if (screen != null) {
      Navigator.of(context).push(flowRoute((_) => screen));
    }
  }
}
