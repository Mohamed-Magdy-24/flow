import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/outbound_destination_dto.dart';

/// The outbound destinations panel as it stands: the registry list when
/// this account may read it (null for anyone else — no queue, no picker,
/// the request form stays), the purpose being asked for, the registry's
/// answer to the last request, and whether a request is in flight.
class OutboundDestinationsState {
  const OutboundDestinationsState({
    this.destinations,
    this.purpose = DestinationPurpose.manual,
    this.answer,
    this.busy = false,
  });

  final List<OutboundDestinationDto>? destinations;
  final DestinationPurpose purpose;
  final OutboundDestinationDto? answer;
  final bool busy;

  List<OutboundDestinationDto> get approved =>
      (destinations ?? const <OutboundDestinationDto>[])
          .where((d) => d.status == DestinationStatus.approved)
          .toList();

  OutboundDestinationsState copyWith({
    List<OutboundDestinationDto>? destinations,
    bool clearDestinations = false,
    DestinationPurpose? purpose,
    OutboundDestinationDto? answer,
    bool? busy,
  }) => OutboundDestinationsState(
    destinations: clearDestinations
        ? null
        : (destinations ?? this.destinations),
    purpose: purpose ?? this.purpose,
    answer: answer ?? this.answer,
    busy: busy ?? this.busy,
  );
}

/// Asking for a new outbound address and, for an integration
/// administrator, reading the registry queue. The cubit owns the two
/// text controllers for the panel's lifetime and disposes them on
/// close, so the panel itself stays stateless.
class OutboundDestinationsCubit extends Cubit<OutboundDestinationsState> {
  OutboundDestinationsCubit(this._repo, this._notice)
    : super(const OutboundDestinationsState()) {
    load();
  }

  final AdminRepository _repo;
  final NoticeCubit _notice;

  final url = TextEditingController();
  final note = TextEditingController();

  Future<void> load() async {
    try {
      final destinations = await _repo.outboundDestinations();
      if (!isClosed) emit(state.copyWith(destinations: destinations));
    } catch (_) {
      // Not an integration administrator (or no answer): no queue, no picker.
      if (!isClosed) emit(state.copyWith(clearDestinations: true));
    }
  }

  /// Picking an approved address fills the URL field with it.
  void pick(String label) {
    url.text = label;
    if (!isClosed) emit(state.copyWith());
  }

  void setPurpose(DestinationPurpose purpose) {
    if (!isClosed) emit(state.copyWith(purpose: purpose));
  }

  Future<void> request() async {
    if (!isClosed) emit(state.copyWith(busy: true));
    try {
      final answer = await _repo.requestOutboundDestination(
        url: url.text.trim(),
        purpose: state.purpose,
        note: note.text.trim().isEmpty ? null : note.text.trim(),
      );
      if (!isClosed) emit(state.copyWith(answer: answer));
      _notice.show('destinations.requested.${answer.status.wire}');
      await load();
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  @override
  Future<void> close() {
    url.dispose();
    note.dispose();
    return super.close();
  }
}
