import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_record_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_view_dto.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_live_refresh.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_reload_queue.dart';

/// What the Navision modules screen shows: the permitted modules, the
/// open one, its records, whether NAV lets this sign-in write them,
/// and the last read failure still waiting on a retry. A failure
/// never clears what is already on screen.
class NavisionModulesState {
  const NavisionModulesState({
    this.modules = const [],
    this.selected,
    this.records = const [],
    this.loaded = false,
    this.writable = false,
    this.failure,
  });

  final List<NavisionModuleDto> modules;
  final NavisionModuleDto? selected;
  final List<NavisionRecordDto> records;
  final bool loaded;
  final bool writable;

  /// The last modules/records read failure, shown with a retry until
  /// a read lands. Null while reads are landing.
  final Failure? failure;

  NavisionModulesState copyWith({
    List<NavisionModuleDto>? modules,
    NavisionModuleDto? selected,
    List<NavisionRecordDto>? records,
    bool? loaded,
    bool? writable,
    Failure? failure,
    bool clearFailure = false,
  }) => NavisionModulesState(
    modules: modules ?? this.modules,
    selected: selected ?? this.selected,
    records: records ?? this.records,
    loaded: loaded ?? this.loaded,
    writable: writable ?? this.writable,
    failure: clearFailure ? null : failure ?? this.failure,
  );
}

/// The Navision modules mirror's reads and writes. No NAV push
/// exists, so records re-read every five seconds — foreground only
/// and never overlapping itself (a tick during a read coalesces into
/// it; an explicit re-read queues once behind it and invalidates the
/// running read's emit, so a module switch, search or write is never
/// hidden by a poll that started before it). A failed read — poll
/// included — keeps what is on screen and surfaces in the state with
/// a retry instead of being swallowed; a failed write says why
/// through the notice, as before.
class NavisionModulesCubit extends Cubit<NavisionModulesState> {
  NavisionModulesCubit(
    this._repository,
    this._notice, {
    this.pollInterval = const Duration(seconds: 5),
    bool Function()? isForeground,
  }) : _isForeground = isForeground ?? DocumentLiveRefresh.appInForeground,
       super(const NavisionModulesState()) {
    _loadModules();
    _poll = Timer.periodic(pollInterval, (_) {
      if (_isForeground()) _queue.reload(silent: true, read: _read);
    });
  }

  final ArchiveRepository _repository;
  final NoticeCubit _notice;
  final Duration pollInterval;
  final bool Function() _isForeground;
  late final _queue = DocumentReloadQueue(isClosed: () => isClosed);
  Timer? _poll;
  String _query = '';

  Future<void> _loadModules() async {
    try {
      final modules = await _repository.navModules();
      if (isClosed) return;
      emit(
        state.copyWith(
          modules: modules,
          selected: modules.isEmpty ? null : modules.first,
          loaded: modules.isEmpty ? true : state.loaded,
          clearFailure: true,
        ),
      );
      await refresh();
    } catch (e) {
      if (!isClosed) emit(state.copyWith(failure: Failure.from(e)));
    }
  }

  /// One explicit re-read of the open module's records (search,
  /// module switch, after a write, retry).
  Future<void> refresh() => _queue.reload(silent: false, read: _read);

  /// Retries whichever read failed: the modules list when it never
  /// landed, otherwise the open module's records.
  Future<void> retry() =>
      state.modules.isEmpty && !state.loaded ? _loadModules() : refresh();

  Future<void> _read(bool silent, int generation) async {
    // Read the open module and query when this read starts, not when
    // it was queued, so a queued re-read answers the latest ask.
    final module = state.selected;
    if (module == null) return;
    final query = _query.trim();
    try {
      final records = await _repository.navModuleRecords(
        module.integrationId,
        module.sourceId,
        query: query.isEmpty ? null : query,
      );
      if (_queue.isCurrent(generation)) {
        emit(
          state.copyWith(
            records: records.records,
            writable: records.writable,
            loaded: true,
            clearFailure: true,
          ),
        );
      }
    } catch (e) {
      if (_queue.isCurrent(generation)) {
        emit(state.copyWith(failure: Failure.from(e)));
      }
    }
  }

  /// Opens [module] and re-reads its records; the records already on
  /// screen stay until the new module's land.
  void select(NavisionModuleDto? module) {
    if (isClosed || module == null) return;
    emit(state.copyWith(selected: module));
    refresh();
  }

  /// Searches the open module; polls keep asking the same query.
  void search(String query) {
    if (isClosed) return;
    _query = query;
    refresh();
  }

  /// Writes one record back to NAV, then re-reads. A refusal says
  /// why through the notice and leaves the records as they were.
  Future<void> write(NavisionWriteDto body) async {
    final module = state.selected;
    if (module == null || isClosed) return;
    try {
      await _repository.navModuleWrite(
        module.integrationId,
        module.sourceId,
        body,
      );
      await refresh();
    } catch (e) {
      if (!isClosed) _notice.fail(e);
    }
  }

  @override
  Future<void> close() {
    _poll?.cancel();
    _queue.dispose();
    return super.close();
  }
}
