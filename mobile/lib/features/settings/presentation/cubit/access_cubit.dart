import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// What the access screen needs: the people and the types, factories and departments they can get.
class AccessData {
  const AccessData(this.users, this.options);
  final JsonMap users;
  final JsonMap options;
}

/// Account access list: loads people and options together, reloads after a save.
class AccessCubit extends Cubit<ResourceState<AccessData>> {
  AccessCubit(this._repo) : super(const ResourceLoading()) {
    reload();
  }
  final AdminRepository _repo;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final r = await Future.wait([_repo.accessUsers(), _repo.accessOptions()]);
      if (!isClosed) emit(ResourceLoaded(AccessData(r[0], r[1])));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  /// Saves one person's types, factories and department. Throws so the sheet can say why.
  Future<void> saveAccess(String userId, JsonMap access) => _repo.saveAccess(userId, access);
}
