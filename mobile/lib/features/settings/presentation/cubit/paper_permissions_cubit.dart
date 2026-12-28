import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_dto.dart';

/// Paper rights (#34): the overview the web screen reads, and one
/// person's save. A save that widens access is held for a checker and
/// says so instead of claiming it landed.
class PaperPermissionsCubit extends ResourceCubit<PaperPermissionsOverviewDto> {
  PaperPermissionsCubit(AdminRepository repo, this._notice)
    : _repo = repo,
      super(repo.paperPermissions);

  final AdminRepository _repo;
  final NoticeCubit _notice;

  /// True when the save was accepted (applied or held for a checker);
  /// a refusal is shown and the editor stays open.
  Future<bool> save(String userId, List<PaperGrantDto> grants) async {
    try {
      final pending = await _repo.savePaperPermissions(userId, grants);
      _notice.show(
        pending == null ? 'paper.saved' : 'pendingChanges.submitted',
      );
    } catch (e) {
      _notice.fail(e);
      return false;
    }
    if (!isClosed) await reload();
    return true;
  }
}

/// The ticked set while one person's rights are edited: grants by
/// their identity key, seeded from what the person already holds.
class PaperGrantDraftCubit extends Cubit<Map<String, PaperGrantDto>> {
  PaperGrantDraftCubit(List<PaperGrantDto> held)
    : super({for (final grant in held) grant.key: grant});

  void toggle(PaperGrantDto grant, bool ticked) {
    final next = {...state};
    if (ticked) {
      next[grant.key] = grant;
    } else {
      next.remove(grant.key);
    }
    emit(next);
  }

  List<PaperGrantDto> get grants => state.values.toList();
}
