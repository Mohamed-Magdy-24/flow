import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:material_ui/material_ui.dart';
/// The page title and its one-line hint.
class NavisionModulesIntro extends StatelessWidget {
  const NavisionModulesIntro({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        strings('archive.tabNavision'),
        style: flowText(
          Tk.tDisplay,
          w: FontWeight.w600,
          height: 1.15,
          letter: -0.68,
        ),
      ),
      const SizedBox(height: Tk.s2),
      Text(
        strings('archive.navHint'),
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
      const SizedBox(height: Tk.s4),
    ],
  );
}

/// What the page shows when there is no module to list: nothing to read yet,
/// a failure with its retry, or the loader.
class NavisionModulesEmptyFace extends StatelessWidget {
  const NavisionModulesEmptyFace({
    super.key,
    required this.strings,
    required this.loaded,
    required this.failure,
    required this.onRetry,
  });

  final Strings strings;
  final bool loaded;
  final Failure? failure;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    if (loaded) return FlowEmpty(strings('archive.navNoSources'));
    if (failure != null) {
      return FlowErrorView(
        message: failure!.sentence(strings),
        onRetry: onRetry,
        retryLabel: strings('retry'),
      );
    }
    return const FlowLoadingView(size: 64, inCard: true);
  }
}
