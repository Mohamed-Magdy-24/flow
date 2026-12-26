import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// The delegations list, and what a manager or requester can do with it.
class DelegationsCubit extends ResourceCubit<List<PayloadDto>> {
  DelegationsCubit(
    CollaborationRepository repo,
    this._notice, {
    required this.canManage,
  }) : _repo = repo,
       super(
         () => canManage ? repo.delegations() : Future.value(<PayloadDto>[]),
       );
  final CollaborationRepository _repo;
  final NoticeCubit _notice;
  final bool canManage;

  Future<void> delete(String id) async {
    try {
      await _repo.deleteDelegation(id);
      _notice.show('saved');
      await reload();
    } catch (e) {
      _notice.fail(e);
    }
  }

  /// The people a delegation can go to, or null (reason shown) when the list could not be read.
  Future<List<PayloadDto>?> contacts() async {
    try {
      return await _repo.contacts();
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }
}
