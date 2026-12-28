import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

/// Pops a go_router page when possible, otherwise a dialog/sheet route.
/// A no-op on the root route instead of asserting in GoRouter.
abstract final class FlowPop {
  static void safePop<T>(BuildContext context, [T? result]) {
    final router = GoRouter.maybeOf(context);
    if (router != null && router.canPop()) {
      context.pop<T>(result);
    } else if (Navigator.of(context).canPop()) {
      Navigator.of(context).pop<T>(result);
    }
  }
}
