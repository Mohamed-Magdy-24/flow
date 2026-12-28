import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/access_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';

/// What the access screen needs: the people and the types, factories
/// and departments they can get, already parsed.
class AccessData {
  const AccessData(this.users, this.options);
  final List<SettingsUserDto> users;
  final AccessOptionsData options;
}

/// Account access list: loads people and options together, reloads after a save.
class AccessCubit extends ResourceCubit<AccessData> {
  AccessCubit(AdminRepository repo) : _repo = repo, super(() => _load(repo));
  final AdminRepository _repo;

  static Future<AccessData> _load(AdminRepository repo) async {
    final (users, options) = await (
      repo.accessUsers(),
      repo.accessOptions(),
    ).wait;
    return AccessData(users, options);
  }

  /// Saves one person's types, factories and department. Throws so the sheet
  /// can say why; a pending outcome means a checker must approve it first.
  Future<PendingOutcome?> saveAccess(String userId, AccessGrantDraft access) =>
      _repo.saveAccess(userId, access);
}
