import 'dart:convert';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/config_transfer_dto.dart';

/// History rows shown before "show all", as on the web.
const configHistoryPageSize = 5;

enum ConfigHistoryPhase { loading, failed, ready }

/// Everything the configuration-transfer screen prints (#34).
class ConfigTransferState {
  const ConfigTransferState({
    this.phase = ConfigHistoryPhase.loading,
    this.failure,
    this.history = const [],
    this.showAll = false,
    this.exporting = false,
    this.checking = false,
    this.applying = false,
    this.fileName,
    this.preview,
  });

  final ConfigHistoryPhase phase;
  final Failure? failure;
  final List<ConfigTransferRowDto> history;
  final bool showAll;
  final bool exporting;
  final bool checking;
  final bool applying;
  final String? fileName;
  final ConfigTransferReportDto? preview;

  List<ConfigTransferRowDto> get visibleHistory =>
      showAll ? history : history.take(configHistoryPageSize).toList();
  bool get hasMoreHistory => history.length > configHistoryPageSize;
  bool get canApply => preview != null && !applying && !checking;

  ConfigTransferState copyWith({
    ConfigHistoryPhase? phase,
    Failure? failure,
    List<ConfigTransferRowDto>? history,
    bool? showAll,
    bool? exporting,
    bool? checking,
    bool? applying,
    String? fileName,
    bool clearFile = false,
    ConfigTransferReportDto? preview,
    bool clearPreview = false,
  }) => ConfigTransferState(
    phase: phase ?? this.phase,
    failure: failure ?? this.failure,
    history: history ?? this.history,
    showAll: showAll ?? this.showAll,
    exporting: exporting ?? this.exporting,
    checking: checking ?? this.checking,
    applying: applying ?? this.applying,
    fileName: clearFile ? null : fileName ?? this.fileName,
    preview: clearPreview ? null : preview ?? this.preview,
  );
}

/// Configuration transfer (#34): export the whole configuration as one
/// file, check a picked file with a dry run, apply it, and read the
/// history — the web screen's flow, through its endpoints. A widening
/// import is held whole for a checker and says so.
class ConfigTransferCubit extends Cubit<ConfigTransferState> {
  ConfigTransferCubit(this._repo, this._notice)
    : super(const ConfigTransferState()) {
    loadHistory();
  }

  final AdminRepository _repo;
  final NoticeCubit _notice;
  String? _fileText;

  Future<void> loadHistory() async {
    try {
      final history = await _repo.configurationTransfers();
      if (!isClosed) {
        emit(state.copyWith(phase: ConfigHistoryPhase.ready, history: history));
      }
    } catch (e) {
      if (!isClosed) {
        emit(
          state.copyWith(
            phase: ConfigHistoryPhase.failed,
            failure: Failure.from(e),
          ),
        );
      }
    }
  }

  void toggleShowAll() => emit(state.copyWith(showAll: !state.showAll));

  /// The exported file's bytes for the save dialog, or null on a
  /// refusal, which is shown. History reloads behind it, as the web
  /// refreshes its list after an export.
  Future<List<int>?> exportConfiguration() async {
    if (state.exporting) return null;
    emit(state.copyWith(exporting: true));
    try {
      final bytes = await _repo.exportConfiguration();
      if (!isClosed) emit(state.copyWith(exporting: false));
      _notice.show('configTransfer.exported');
      await loadHistory();
      return bytes;
    } catch (e) {
      if (!isClosed) emit(state.copyWith(exporting: false));
      _notice.fail(e);
      return null;
    }
  }

  /// A picked file: refused by name when it is not JSON, otherwise
  /// checked at once with the server's dry run, as on the web.
  Future<void> picked(String name, String text) async {
    try {
      jsonDecode(text);
    } on FormatException {
      _fileText = null;
      emit(state.copyWith(clearFile: true, clearPreview: true));
      _notice.show('configTransfer.notJson');
      return;
    }
    _fileText = text;
    emit(state.copyWith(fileName: name, checking: true, clearPreview: true));
    try {
      final report = await _repo.importConfiguration(text, dryRun: true);
      if (!isClosed) emit(state.copyWith(checking: false, preview: report));
    } catch (e) {
      if (!isClosed) emit(state.copyWith(checking: false, clearPreview: true));
      _notice.fail(e);
    }
  }

  /// Applies the checked file. A pending outcome means a checker must
  /// approve the widening import first; nothing was applied.
  Future<void> apply() async {
    final text = _fileText;
    if (text == null || !state.canApply) return;
    emit(state.copyWith(applying: true));
    try {
      final report = await _repo.importConfiguration(text, dryRun: false);
      _fileText = null;
      if (!isClosed) {
        emit(
          state.copyWith(
            applying: false,
            clearFile: true,
            preview: report.pending ? null : report,
            clearPreview: report.pending,
          ),
        );
      }
      _notice.show(
        report.pending ? 'pendingChanges.submitted' : 'configTransfer.applied',
      );
      await loadHistory();
    } catch (e) {
      if (!isClosed) emit(state.copyWith(applying: false));
      _notice.fail(e);
    }
  }
}
