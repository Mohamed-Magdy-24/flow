import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';

import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';

class DelegationFormState {
  const DelegationFormState({
    this.users = const [],
    this.busy = false,
    this.delegateId,
    this.delegatorId,
    this.start,
    this.end,
  });
  final List<DelegationPersonDto> users;
  final bool busy;

  /// Who approves, who they approve for (null means myself), and the
  /// window. The sheet's selections live here, not in widget state.
  final String? delegateId;
  final String? delegatorId;
  final DateTime? start;
  final DateTime? end;

  DelegationDraftDto get draft => DelegationDraftDto(
    delegateId: delegateId,
    delegatorId: delegatorId,
    start: start,
    end: end,
  );

  DelegationFormState copyWith({
    List<DelegationPersonDto>? users,
    bool? busy,
    String? delegateId,
    bool clearDelegate = false,
    String? delegatorId,
    bool clearDelegator = false,
    DateTime? start,
    DateTime? end,
  }) => DelegationFormState(
    users: users ?? this.users,
    busy: busy ?? this.busy,
    delegateId: clearDelegate ? null : (delegateId ?? this.delegateId),
    delegatorId: clearDelegator ? null : (delegatorId ?? this.delegatorId),
    start: start ?? this.start,
    end: end ?? this.end,
  );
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
      final users = [
        for (final user in await _repo.users())
          DelegationPersonDto.fromPerson(user),
      ];
      if (!isClosed) emit(state.copyWith(users: users));
    } catch (e, st) {
      FlowErrorLog.swallowed('delegationform', e, st);
    }
  }

  void setDelegate(String? id) {
    if (!isClosed) {
      emit(state.copyWith(delegateId: id, clearDelegate: id == null));
    }
  }

  void setDelegator(String? id) {
    if (!isClosed) {
      emit(state.copyWith(delegatorId: id, clearDelegator: id == null));
    }
  }

  void setStart(DateTime start) {
    if (!isClosed) emit(state.copyWith(start: start));
  }

  void setEnd(DateTime end) {
    if (!isClosed) emit(state.copyWith(end: end));
  }

  /// Creates the delegation as selected. True when the server took it.
  Future<bool> save() async {
    emit(state.copyWith(busy: true));
    try {
      await _repo.createDelegation(
        delegateId: state.delegateId!,
        delegatorId: state.delegatorId,
        startsAt: state.start!,
        endsAt: state.end!,
      );
      return true;
    } catch (e) {
      if (!isClosed) emit(state.copyWith(busy: false));
      _notice.fail(e);
      return false;
    }
  }
}
