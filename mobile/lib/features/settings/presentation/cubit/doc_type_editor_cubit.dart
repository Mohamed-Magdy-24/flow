import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';

/// What the editor opens with: the roles to choose from, the people a stage
/// can be handed to and, when editing, the current definition.
class DocTypeEditorData {
  const DocTypeEditorData(
    this.roles,
    this.definition, [
    this.people = const [],
  ]);

  final List<String> roles;
  final PayloadDto? definition;
  final List<DocTypePersonDto> people;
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
    var roles = me.dto('catalog').strings('roles');
    if (roles.isEmpty) roles = AppConfig.fallbackRoles;
    PayloadDto? definition;
    if (typeId != null) {
      final items = await admin.documentTypes();
      definition = items.firstWhere(
        (item) => item.string('id') == typeId,
        orElse: () => throw ApiException(404),
      );
    }
    var people = const <DocTypePersonDto>[];
    try {
      people = DocTypePersonDto.listFromPayloads(await admin.users());
    } catch (error, stack) {
      // The holder dropdown still offers roles without the people list.
      FlowErrorLog.swallowed('docTypeEditor.people', error, stack);
    }
    return DocTypeEditorData(roles, definition, people);
  }

  /// Saves the whole definition. Returns true when the server accepted it.
  Future<bool> save(PayloadDto body, {String? code}) async {
    try {
      if (creating) {
        await _admin.createDocumentType(body.copyWith({'code': code}));
      } else {
        await _admin.updateDocumentType(typeId!, body);
      }
      _notice.show(creating ? 'docadmin.created' : 'docadmin.saved');
      return true;
    } catch (error) {
      _notice.fail(error);
      return false;
    }
  }
}
