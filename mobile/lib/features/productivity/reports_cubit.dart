import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/productivity/reports_dtos.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

/// What the Reports-and-tools page shows: the setup checklist (null
/// while loading or after a failure the screen can retry), the account
/// the checklist rows open their screens with, and which report file
/// is downloading right now.
class ReportsState {
  const ReportsState({this.setup, this.me, this.failure, this.downloading});

  final SetupAssistantView? setup;
  final MeAccount? me;
  final Failure? failure;

  /// `kind:format` of the download in flight, null when idle.
  final String? downloading;

  bool get loading => setup == null && failure == null;
  bool isDownloading(ReportKind kind, ReportFormat format) =>
      downloading == '${kind.wire}:${format.wire}';
}

/// Drives Reports and tools, mirroring the web page: the setup
/// checklist from `/setup-assistant` and the three report downloads.
/// The page itself is ungated like the web route; each download is
/// gated by the server and a refusal is a notice, never a fake file.
class ReportsCubit extends Cubit<ReportsState> {
  ReportsCubit(this._productivity, this._profile, this._notice)
    : super(const ReportsState()) {
    load();
  }

  final ProductivityRepository _productivity;
  final ProfileRepository _profile;
  final NoticeCubit _notice;

  Future<void> load() async {
    if (!isClosed) emit(const ReportsState());
    try {
      final setup = await _productivity.setupAssistant();
      MeAccount? me;
      try {
        me = await _profile.me();
      } catch (e, st) {
        // Rows simply stop opening screens; the checklist still reads.
        FlowErrorLog.swallowed('reports:me', e, st);
      }
      if (!isClosed) emit(ReportsState(setup: setup, me: me));
    } catch (e) {
      if (!isClosed) emit(ReportsState(failure: Failure.from(e)));
    }
  }

  /// The report file's bytes, or null after a notice when the server
  /// refused or the download failed. Saving is the screen's job, the
  /// same save dialog every other download uses.
  Future<List<int>?> download(ReportKind kind, ReportFormat format) async {
    if (state.downloading != null) return null;
    emit(
      ReportsState(
        setup: state.setup,
        me: state.me,
        downloading: '${kind.wire}:${format.wire}',
      ),
    );
    try {
      return await _productivity.downloadReport(kind, format);
    } catch (e) {
      _notice.fail(e);
      return null;
    } finally {
      if (!isClosed) {
        emit(ReportsState(setup: state.setup, me: state.me));
      }
    }
  }
}
