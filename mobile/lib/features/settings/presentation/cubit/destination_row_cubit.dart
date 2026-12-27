import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/outbound_destination_dto.dart';

/// One registry row as the approver is deciding it: whether private
/// addresses are allowed, whether that was separately acknowledged,
/// and whether the decision is in flight. Approving an address that
/// may resolve inside the local network takes the acknowledgement.
class DestinationRowState {
  const DestinationRowState({
    required this.allowPrivate,
    this.acknowledged = false,
    this.busy = false,
  });

  final bool allowPrivate;
  final bool acknowledged;
  final bool busy;

  bool get approveBlocked => busy || (allowPrivate && !acknowledged);

  DestinationRowState copyWith({
    bool? allowPrivate,
    bool? acknowledged,
    bool? busy,
  }) => DestinationRowState(
    allowPrivate: allowPrivate ?? this.allowPrivate,
    acknowledged: acknowledged ?? this.acknowledged,
    busy: busy ?? this.busy,
  );
}

/// The decision on one outbound destination. A fresh cubit per row
/// identity and status, so a decided row never carries the previous
/// acknowledgement into its next state.
class DestinationRowCubit extends Cubit<DestinationRowState> {
  DestinationRowCubit(
    this._repo,
    this._notice, {
    required this.destination,
    required this.onDecided,
  }) : super(DestinationRowState(allowPrivate: destination.allowPrivate));

  final AdminRepository _repo;
  final NoticeCubit _notice;
  final OutboundDestinationDto destination;
  final Future<void> Function() onDecided;

  void setAllowPrivate(bool value) {
    if (isClosed) return;
    emit(state.copyWith(allowPrivate: value, acknowledged: false));
  }

  void setAcknowledged(bool value) {
    if (isClosed) return;
    emit(state.copyWith(acknowledged: value));
  }

  Future<void> approve() => _decide(
    (repo) => repo.approveOutboundDestination(
      destination.id,
      allowPrivate: state.allowPrivate,
    ),
  );

  Future<void> revoke() =>
      _decide((repo) => repo.revokeOutboundDestination(destination.id));

  Future<void> _decide(Future<void> Function(AdminRepository repo) act) async {
    if (state.busy || isClosed) return;
    emit(state.copyWith(busy: true));
    try {
      await act(_repo);
      _notice.show('destinations.decided');
      await onDecided();
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }
}
