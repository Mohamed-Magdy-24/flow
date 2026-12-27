import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/integration_dto.dart';

/// The integrations screen's read: the connections, the call log under
/// the two filters, and the one honest phone action — replaying a call
/// that failed.
class IntegrationsState {
  const IntegrationsState({
    this.items,
    this.calls,
    this.direction = IntegrationDirectionFilter.all,
    this.stateFilter = IntegrationStateFilter.all,
    this.error,
  });

  /// Null until the first read lands; the screen shows its loading card.
  final List<PayloadDto>? items;
  final List<PayloadDto>? calls;
  final IntegrationDirectionFilter direction;
  final IntegrationStateFilter stateFilter;

  /// The read's failure, shown as it always was: a card, not a retry
  /// loop the screen never offered.
  final Object? error;

  IntegrationsState copyWith({
    List<PayloadDto>? items,
    List<PayloadDto>? calls,
    IntegrationDirectionFilter? direction,
    IntegrationStateFilter? stateFilter,
    Object? error,
    bool clearError = false,
  }) => IntegrationsState(
    items: items ?? this.items,
    calls: calls ?? this.calls,
    direction: direction ?? this.direction,
    stateFilter: stateFilter ?? this.stateFilter,
    error: clearError ? null : (error ?? this.error),
  );
}

class IntegrationsCubit extends Cubit<IntegrationsState> {
  IntegrationsCubit(this._repo, this._notice)
    : super(const IntegrationsState()) {
    load();
  }

  final AdminRepository _repo;
  final NoticeCubit _notice;

  Future<void> load() async {
    try {
      final items = await _repo.integrations();
      final calls = await _repo.integrationCalls(
        direction: state.direction.wire,
        state: state.stateFilter.wire,
      );
      if (!isClosed) {
        emit(state.copyWith(items: items, calls: calls, clearError: true));
      }
    } catch (e) {
      if (!isClosed) emit(state.copyWith(error: e));
    }
  }

  Future<void> setDirection(IntegrationDirectionFilter direction) async {
    emit(state.copyWith(direction: direction));
    await load();
  }

  Future<void> setStateFilter(IntegrationStateFilter stateFilter) async {
    emit(state.copyWith(stateFilter: stateFilter));
    await load();
  }

  Future<void> replay(IntegrationCallDto call) async {
    try {
      await _repo.replayIntegrationCall('${call.id}');
      _notice.show('integrations.replayed');
    } catch (e) {
      _notice.fail(e);
    }
    await load();
  }
}
