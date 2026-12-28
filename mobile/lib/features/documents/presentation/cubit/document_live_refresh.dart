import 'dart:async';

import 'package:flutter/foundation.dart' show FlutterError;
import 'package:flutter/widgets.dart' show AppLifecycleState, WidgetsBinding;

/// The document page's live tick: re-read while the paper walks its
/// cycle, pause in the background, stop for good on [dispose]. What a
/// tick does (only an in-review paper reloads) stays with the cubit.
class DocumentLiveRefresh {
  DocumentLiveRefresh({
    required this._interval,
    required this._onTick,
    bool Function()? isForeground,
  }) : _isForeground = isForeground ?? appInForeground;

  final Duration _interval;
  final void Function() _onTick;
  final bool Function() _isForeground;
  Timer? _timer;

  /// Foreground only while resumed; no binding yet (tests) counts —
  /// [WidgetsBinding.instance] throws before initialization, so that
  /// case is caught rather than crashing the tick.
  static bool appInForeground() {
    try {
      final lifecycle = WidgetsBinding.instance.lifecycleState;
      return lifecycle == null || lifecycle == AppLifecycleState.resumed;
    } on FlutterError {
      return true;
    }
  }

  void start() {
    _timer ??= Timer.periodic(_interval, (_) {
      if (_isForeground()) _onTick();
    });
  }

  void dispose() {
    _timer?.cancel();
    _timer = null;
  }
}
