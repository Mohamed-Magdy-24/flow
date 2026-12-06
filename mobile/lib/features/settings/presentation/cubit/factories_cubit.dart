import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// Factories list: loads the sites, reloads after a create or edit.
class FactoriesCubit extends Cubit<ResourceState<List<JsonMap>>> {
  FactoriesCubit(this._repo) : super(const ResourceLoading()) {
    reload();
  }
  final AdminRepository _repo;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final items = await _repo.sites();
      if (!isClosed) emit(ResourceLoaded(items));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> createSite(JsonMap site) => _repo.createSite(site);

  Future<void> updateSite(String id, JsonMap site) => _repo.updateSite(id, site);
}
