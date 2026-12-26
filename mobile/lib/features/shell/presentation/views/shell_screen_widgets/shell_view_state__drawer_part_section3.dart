part of '../shell_screen.dart';

extension _ShellViewStateParts4Section3 on _ShellViewState {
  Widget _shellViewStateDrawerPartSection3(String Function(String) t) {
    return Row(
      children: [
        const FlowLogo(size: 36),
        const SizedBox(width: Tk.s3),
        Expanded(
          child: Text(
            t('appName'),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
        ),
      ],
    );
  }
}
