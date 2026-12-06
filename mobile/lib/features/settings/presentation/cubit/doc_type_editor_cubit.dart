import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// What the editor opens with: the roles to choose from and, when editing, the current definition.
class DocTypeEditorData {
  const DocTypeEditorData(this.roles, this.definition);
  final List<String> roles;
  final JsonMap? definition;
}

class DocTypeEditorCubit extends Cubit<ResourceState<DocTypeEditorData>> {
  DocTypeEditorCubit(this._admin, this._profile, this._notice, this.typeId) : super(const ResourceLoading()) {
    _load();
  }
  final AdminRepository _admin;
  final ProfileRepository _profile;
  final NoticeCubit _notice;
  final String? typeId;
  bool get creating => typeId == null;

  Future<void> _load() async {
    try {
      final me = await _profile.me();
      var roles = (((me['catalog'] as Map<String, dynamic>?)?['roles'] as List<dynamic>?) ?? const []).cast<String>();
      if (roles.isEmpty) roles = AppConfig.fallbackRoles;
      JsonMap? definition;
      if (!creating) {
        final items = await _admin.documentTypes();
        definition = items.firstWhere((x) => x['id'] == typeId, orElse: () => throw ApiException(404));
      }
      if (!isClosed) emit(ResourceLoaded(DocTypeEditorData(roles, definition)));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  /// Saves the whole definition. Returns true when the server accepted it.
  Future<bool> save(JsonMap body, {String? code}) async {
    try {
      if (creating) {
        await _admin.createDocumentType({...body, 'code': code});
      } else {
        await _admin.updateDocumentType(typeId!, body);
      }
      _notice.show(creating ? 'docadmin.created' : 'docadmin.saved');
      return true;
    } catch (e) {
      _notice.fail(e);
      return false;
    }
  }
}
