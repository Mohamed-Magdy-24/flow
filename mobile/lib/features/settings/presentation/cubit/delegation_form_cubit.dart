import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';

import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';

class DelegationFormState {
  const DelegationFormState({this.users = const [], this.busy = false});
  final List<PayloadDto> users;
  final bool busy;
}

/// The new-delegation sheet. The list of other users (for acting on someone's behalf) is optional.
class DelegationFormCubit extends Cubit<DelegationFormState> {
  DelegationFormCubit(this._repo, this._notice)
    : super(const DelegationFormState()) {
    _loadUsers();
  }
  final CollaborationRepository _repo;
  final NoticeCubit _notice;

  Future<void> _loadUsers() async {
    try {
      final users = await _repo.users();
      if (!isClosed) emit(DelegationFormState(users: users));
    } catch (e, st) {
      FlowErrorLog.swallowed('delegationform', e, st);
    }
  }

  Future<bool> save({
    required String delegateId,
    String? delegatorId,
    required DateTime start,
    required DateTime end,
  }) async {
    emit(DelegationFormState(users: state.users, busy: true));
    try {
      await _repo.createDelegation(
        delegateId: delegateId,
        delegatorId: delegatorId,
        startsAt: start,
        endsAt: end,
      );
      return true;
    } catch (e) {
      emit(DelegationFormState(users: state.users));
      _notice.fail(e);
      return false;
    }
  }
}
