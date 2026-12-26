import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

/// Pops a go_router page when possible, otherwise a dialog/sheet route.
/// A no-op on the root route instead of asserting in GoRouter.
extension FlowPop on BuildContext {
  void safePop<T>([T? result]) {
    final router = GoRouter.maybeOf(this);
    if (router != null && router.canPop()) {
      pop<T>(result);
    } else if (Navigator.of(this).canPop()) {
      Navigator.of(this).pop<T>(result);
    }
  }
}
