import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';

/// A value that is being loaded, has loaded, or failed with a [Failure].
sealed class ResourceState<T> {
  const ResourceState();
}

class ResourceLoading<T> extends ResourceState<T> {
  const ResourceLoading();
}

class ResourceLoaded<T> extends ResourceState<T> {
  const ResourceLoaded(this.data);
  final T data;
}

class ResourceFailed<T> extends ResourceState<T> {
  const ResourceFailed(this.failure);
  final Failure failure;
}

/// Loads one value through a loader and keeps the three states.
///
/// This is the shared reload pattern for feature cubits: subclass it with
/// the request as the loader instead of hand-rolling try/emit/Failure.from.
/// [reload] shows the loading state again, like a new request, and never
/// throws — the failure is the state. [load] is the same cycle for callers
/// that need the value (or the throw) themselves. A cubit whose request
/// parameters change (a year, a search query, a status filter) points
/// [retarget] at the new request, then reloads; a plain [reload] after
/// that repeats the latest request. Pass `autoLoad: false` when the first
/// load is the caller's decision, not the constructor's.
class ResourceCubit<T> extends Cubit<ResourceState<T>> {
  ResourceCubit(this._loader, {bool autoLoad = true})
    : super(const ResourceLoading()) {
    if (autoLoad) reload();
  }

  Future<T> Function() _loader;

  /// Points the next [reload]/[load] at a different request.
  void retarget(Future<T> Function() loader) => _loader = loader;

  /// One load cycle: loading, then loaded or failed. Returns the value and
  /// rethrows on failure, for callers that report the reason themselves.
  Future<T> load() async {
    if (!isClosed) emit(const ResourceLoading());
    try {
      final data = await _loader();
      if (!isClosed) emit(ResourceLoaded(data));
      return data;
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
      rethrow;
    }
  }

  Future<void> reload() async {
    try {
      await load();
    } catch (_) {
      // Already the state; reload is for screens that render ResourceFailed.
    }
  }
}
