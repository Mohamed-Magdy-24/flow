import 'package:flow_mobile/features/settings/domain/entities/delegation.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';

/// The delegations list, and what a manager or requester can do with it.
class DelegationsCubit extends ResourceCubit<List<Delegation>> {
  DelegationsCubit(
    CollaborationRepository repo,
    this._notice, {
    required this.canManage,
  }) : _repo = repo,
       super(
         () => canManage ? repo.delegations() : Future.value(<Delegation>[]),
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
  Future<List<DelegationPersonDto>?> contacts() async {
    try {
      return [
        for (final contact in await _repo.contacts())
          DelegationPersonDto.fromPerson(contact),
      ];
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }
}
