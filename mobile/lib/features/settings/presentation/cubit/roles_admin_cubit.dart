import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/role_draft_dto.dart';

/// Position roles as data: the catalogue and the bundle choices, and
/// one role's save. A save that widens access is held for a checker
/// and says so instead of claiming it landed.
class RolesAdminCubit extends ResourceCubit<RolesAdminDataDto> {
  RolesAdminCubit(AdminRepository repo, ProfileRepository profile, this._notice)
    : _repo = repo,
      super(() async {
        final (roles, me) = await (repo.roles(), profile.me()).wait;
        return RolesAdminDataDto.of(roles, me.catalogCapabilities);
      });

  final AdminRepository _repo;
  final NoticeCubit _notice;

  /// True when the save was accepted (applied or held for a checker);
  /// a refusal is shown and the editor stays open.
  Future<bool> save(RoleDraftDto draft) async {
    try {
      final pending = draft.isNew
          ? await _repo.createRole(draft)
          : await _repo.updateRole(draft);
      _notice.show(
        pending == null ? 'settings.saved' : 'pendingChanges.submitted',
      );
    } catch (e) {
      _notice.fail(e);
      return false;
    }
    if (!isClosed) await reload();
    return true;
  }
}

/// The role being edited in the sheet: text, flags, claim scope and
/// the ticked bundle, seeded from the catalogue row or blank.
class RoleDraftCubit extends Cubit<RoleDraftDto> {
  RoleDraftCubit(super.seed);

  void update(RoleDraftDto Function(RoleDraftDto draft) change) =>
      emit(change(state));
}
