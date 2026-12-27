import 'dart:async';

/// Serializes one document's reads: at most one runs, at most one waits.
///
/// A silent (poll) request during a running or queued read is
/// coalesced into that read instead of stacking overlapping requests.
/// An explicit request during a read is queued once behind it —
/// further explicit requests join the same queued read — and bumps
/// the generation, so the running read, which started before whatever
/// prompted the explicit reload, can no longer emit over fresher
/// state. Closing bumps the generation too, so a read that finishes
/// after the page closed emits nothing.
class DocumentReloadQueue {
  DocumentReloadQueue({required this._isClosed});

  final bool Function() _isClosed;

  int _generation = 0;
  Future<void>? _inFlight;
  _QueuedReload? _queued;

  /// Whether a read started at [generation] may still emit.
  bool isCurrent(int generation) => !_isClosed() && generation == _generation;

  Future<void> reload({
    required bool silent,
    required Future<void> Function(bool silent, int generation) read,
  }) {
    if (_isClosed()) return Future<void>.value();
    final inFlight = _inFlight;
    if (inFlight == null) return _start(silent, read);
    if (silent) {
      // Coalesce: the running or queued read already covers this tick.
      return _queued?.future ?? inFlight;
    }
    _generation++;
    final queued = _queued;
    if (queued != null && !queued.silent) return queued.future;
    final next = _QueuedReload(silent: false);
    _queued = next;
    queued?.completeWith(next.future);
    return next.future;
  }

  Future<void> _start(
    bool silent,
    Future<void> Function(bool silent, int generation) read,
  ) {
    final generation = _generation;
    final future = read(silent, generation).whenComplete(() {
      _inFlight = null;
      final queued = _queued;
      _queued = null;
      if (queued != null && !_isClosed()) {
        queued.completeWith(_start(queued.silent, read));
      } else {
        queued?.complete();
      }
    });
    _inFlight = future;
    return future;
  }

  /// Invalidates any running read and releases queued callers.
  void dispose() {
    _generation++;
    _queued?.complete();
    _queued = null;
  }
}

/// A reload waiting behind the running one; its callers wait on
/// [future], which completes with the queued read itself.
class _QueuedReload {
  _QueuedReload({required this.silent});

  final bool silent;
  final _completer = Completer<void>();

  Future<void> get future => _completer.future;

  void complete() {
    if (!_completer.isCompleted) _completer.complete();
  }

  void completeWith(Future<void> future) {
    if (!_completer.isCompleted) _completer.complete(future);
  }
}
