import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_extras_dto.dart';

/// What the extras panel shows: the paper's extras once read, the
/// reader's recurring rules, the cadence picked for a new rule, and
/// whether a write is in flight. No extras yet means no panel at all.
class PaperExtrasState {
  const PaperExtrasState({
    this.extras,
    this.rules = const [],
    this.cadence = 'monthly',
    this.busy = false,
  });

  final PaperExtrasDto? extras;
  final List<RecurringPaperDto> rules;
  final String cadence;
  final bool busy;

  PaperExtrasState copyWith({
    PaperExtrasDto? extras,
    List<RecurringPaperDto>? rules,
    String? cadence,
    bool? busy,
  }) => PaperExtrasState(
    extras: extras ?? this.extras,
    rules: rules ?? this.rules,
    cadence: cadence ?? this.cadence,
    busy: busy ?? this.busy,
  );
}

/// Follow (#40), amount in words (#52), QR label (#53) and recurring
/// (#54) for one paper. One extras read feeds the first three; the
/// recurring list is the reader's own rules, pausable and deletable
/// here. Beside the paper, never in its way: a failed read leaves the
/// panel absent, a failed write only says so.
class PaperExtrasCubit extends Cubit<PaperExtrasState> {
  PaperExtrasCubit(this._api, this._notice, {required this.documentId})
    : super(const PaperExtrasState()) {
    _load();
  }

  final ApiClient _api;
  final NoticeCubit _notice;
  final String documentId;

  Future<void> _load() async {
    try {
      final extras = await _api.getDto('/documents/$documentId/extras');
      final rules = await _api.getDto('/recurring-papers');
      if (isClosed) return;
      emit(
        state.copyWith(
          extras: PaperExtrasDto.fromPayload(extras),
          rules: RecurringPaperDto.listFromPayload(rules),
        ),
      );
    } catch (e, st) {
      FlowErrorLog.swallowed('paper-extras', e, st);
    }
  }

  void setCadence(String? cadence) {
    if (isClosed) return;
    emit(state.copyWith(cadence: cadence ?? 'monthly'));
  }

  Future<void> toggleFollow() {
    final following = state.extras?.following ?? false;
    return _act(
      () => following
          ? _api.delete('/documents/$documentId/follow')
          : _api.post('/documents/$documentId/follow', const {}),
    );
  }

  Future<void> createRecurring() => _act(
    () => _api.post('/documents/$documentId/recurring', {
      'cadence': state.cadence,
    }),
  );

  Future<void> toggleRule(RecurringPaperDto rule) => _act(
    () => _api.patch('/recurring-papers/${rule.id}', {'active': !rule.active}),
  );

  Future<void> deleteRule(RecurringPaperDto rule) =>
      _act(() => _api.delete('/recurring-papers/${rule.id}'));

  Future<void> _act(Future<void> Function() run) async {
    if (state.busy || isClosed) return;
    emit(state.copyWith(busy: true));
    try {
      await run();
      await _load();
    } catch (_) {
      _notice.show('extrasFailed');
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }
}
