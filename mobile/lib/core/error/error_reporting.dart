import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';

/// Where one structured log line goes. Tests swap this; production prints.
typedef ErrorLogSink = void Function(String line);

/// The one place unexpected errors are written down.
///
/// Policy: an error a person must act on still reaches them through
/// NoticeCubit or a ResourceFailed state — this log never replaces that.
/// What lands here is what would otherwise vanish: uncaught zone/framework
/// errors, errors a cubit could not handle (BlocObserver.onError), and
/// deliberate fallbacks that swallow a failure to stay non-blocking
/// ([swallowed]). Lines are single-line and structured
/// (`[flow] level=error source=... error=...`) so they can be grepped or
/// forwarded to a crash reporter later without changing call sites.
/// Server bodies are never logged: an [ApiException] is reduced to its
/// status and error code, a [Failure] to its key and code.
class FlowErrorLog {
  FlowErrorLog._();

  static ErrorLogSink sink = debugPrint;

  /// An error nobody handled.
  static void error(String source, Object error, [StackTrace? stack]) =>
      _write('error', source, error, stack);

  /// A failure a fallback deliberately absorbed so the screen could carry
  /// on (a theme read, an optional panel). Still recorded, never shown.
  static void swallowed(String source, Object error, [StackTrace? stack]) =>
      _write('swallowed', source, error, stack);

  /// Lifecycle noise, debug builds only.
  static void debug(String source, String message) {
    if (kDebugMode) sink('[flow] level=debug source=$source $message');
  }

  static void _write(
    String level,
    String source,
    Object error,
    StackTrace? stack,
  ) {
    sink('[flow] level=$level source=$source error=${describe(error)}');
    if (stack != null) sink('[flow] level=$level source=$source stack=$stack');
  }

  /// A log-safe description: type plus the facts that identify the failure,
  /// never a response body or user data.
  static String describe(Object error) {
    if (error is ApiException) {
      final code = Failure.from(error).code;
      return 'ApiException(status=${error.status}${code == null ? '' : ', code=$code'})';
    }
    if (error is Failure) {
      return '${error.runtimeType}(key=${error.messageKey}${error.code == null ? '' : ', code=${error.code}'})';
    }
    final text = error.toString();
    return '${error.runtimeType}: ${text.length > 500 ? '${text.substring(0, 500)}…' : text}';
  }
}

/// Watches every cubit. Handled failures already travel as state/notices;
/// this catches the ones that escape a cubit entirely, which previously
/// had nowhere to go. Create/close/change are debug-only breadcrumbs.
class FlowBlocObserver extends BlocObserver {
  const FlowBlocObserver();

  @override
  void onCreate(BlocBase<dynamic> bloc) {
    super.onCreate(bloc);
    FlowErrorLog.debug('bloc:${bloc.runtimeType}', 'created');
  }

  @override
  void onChange(BlocBase<dynamic> bloc, Change<dynamic> change) {
    super.onChange(bloc, change);
    FlowErrorLog.debug(
      'bloc:${bloc.runtimeType}',
      'state ${change.currentState.runtimeType} -> ${change.nextState.runtimeType}',
    );
  }

  @override
  void onError(BlocBase<dynamic> bloc, Object error, StackTrace stackTrace) {
    FlowErrorLog.error('bloc:${bloc.runtimeType}', error, stackTrace);
    super.onError(bloc, error, stackTrace);
  }

  @override
  void onClose(BlocBase<dynamic> bloc) {
    FlowErrorLog.debug('bloc:${bloc.runtimeType}', 'closed');
    super.onClose(bloc);
  }
}

/// Installs the global hooks: BlocObserver, framework errors, and errors
/// the platform dispatcher would otherwise drop. Call once, inside the
/// guarded zone in main, before runApp. The zone itself is main's job
/// because binding initialization and runApp must share it.
void installErrorReporting() {
  Bloc.observer = const FlowBlocObserver();
  final previous = FlutterError.onError;
  FlutterError.onError = (details) {
    FlowErrorLog.error(
      'flutter${details.library == null ? '' : ':${details.library}'}',
      details.exception,
      details.stack,
    );
    // Keep the framework's own presentation (red screen / console dump in
    // debug) exactly as it was; logging is additive.
    (previous ?? FlutterError.presentError)(details);
  };
  PlatformDispatcher.instance.onError = (error, stack) {
    FlowErrorLog.error('platform', error, stack);
    return true;
  };
}
