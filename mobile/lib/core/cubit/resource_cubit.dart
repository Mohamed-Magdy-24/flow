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

/// Loads one value through [loader] and keeps the three states. [reload] shows the loading state again, like a new request.
class ResourceCubit<T> extends Cubit<ResourceState<T>> {
  ResourceCubit(this._loader) : super(const ResourceLoading()) {
    reload();
  }

  final Future<T> Function() _loader;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final data = await _loader();
      if (!isClosed) emit(ResourceLoaded(data));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }
}
