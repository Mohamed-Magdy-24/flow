import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// What the editor opens with: the roles to choose from and, when editing, the current definition.
class DocTypeEditorData {
  const DocTypeEditorData(
    this.roles,
    this.definition, [
    this.people = const [],
  ]);
  final List<String> roles;
  final PayloadDto? definition;
  final List<PayloadDto> people;
}

class DocTypeEditorCubit extends ResourceCubit<DocTypeEditorData> {
  DocTypeEditorCubit(
    AdminRepository admin,
    ProfileRepository profile,
    this._notice,
    this.typeId,
  ) : _admin = admin,
      super(() => _load(admin, profile, typeId));
  final AdminRepository _admin;
  final NoticeCubit _notice;
  final String? typeId;
  bool get creating => typeId == null;

  static Future<DocTypeEditorData> _load(
    AdminRepository admin,
    ProfileRepository profile,
    String? typeId,
  ) async {
    final me = await profile.me();
    var roles =
        ((PayloadDto.fromDynamic(me.value('catalog'))['roles'] as List<dynamic>?) ??
                const [])
            .cast<String>();
    if (roles.isEmpty) roles = AppConfig.fallbackRoles;
    PayloadDto? definition;
    if (typeId != null) {
      final items = await admin.documentTypes();
      definition = items.firstWhere(
        (x) => x.value('id') == typeId,
        orElse: () => throw ApiException(404),
      );
    }
    var people = const <PayloadDto>[];
    try {
      people = await admin.users();
    } catch (_) {
      people = const [];
    }
    return DocTypeEditorData(roles, definition, people);
  }

  /// Saves the whole definition. Returns true when the server accepted it.
  Future<bool> save(PayloadDto body, {String? code}) async {
    try {
      if (creating) {
        await _admin.createDocumentType(PayloadDto({...body, 'code': code}));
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
