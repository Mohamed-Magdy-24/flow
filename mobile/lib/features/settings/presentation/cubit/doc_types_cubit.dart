import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// Document types list: loads once per screen; a fresh screen reloads.
class DocTypesCubit extends Cubit<ResourceState<List<JsonMap>>> {
  DocTypesCubit(this._repo) : super(const ResourceLoading()) {
    reload();
  }
  final AdminRepository _repo;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final items = await _repo.documentTypes();
      if (!isClosed) emit(ResourceLoaded(items));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }
}
