import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta_draft.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_eta_repository.dart';

class PaperEtaState {
  const PaperEtaState({
    this.eta,
    this.taxCodes = const [],
    this.attempts = const [],
    this.busy = false,
  });

  final PaperEta? eta;
  final List<EtaTaxCode> taxCodes;
  final List<EtaAttempt> attempts;
  final bool busy;

  PaperEtaState copyWith({
    PaperEta? eta,
    List<EtaTaxCode>? taxCodes,
    List<EtaAttempt>? attempts,
    bool? busy,
  }) => PaperEtaState(
    eta: eta ?? this.eta,
    taxCodes: taxCodes ?? this.taxCodes,
    attempts: attempts ?? this.attempts,
    busy: busy ?? this.busy,
  );
}

/// The e-invoice on one paper (#34): one read feeds the panel, the
/// factory's tax codes feed the line picker, and receiver/line entry,
/// build, sign and send go through the repository's endpoints, so every
/// capability, bridge and duplicate-submission rule is the server's.
/// A failed read leaves the panel absent, like the extras.
class PaperEtaCubit extends Cubit<PaperEtaState> {
  PaperEtaCubit(this._repository, this._notice, {required this.documentId})
    : super(const PaperEtaState()) {
    _load();
  }

  final PaperEtaRepository _repository;
  final NoticeCubit _notice;
  final String documentId;

  Future<void> _load() async {
    try {
      final eta = await _repository.read(documentId);
      if (isClosed) return;
      emit(state.copyWith(eta: eta));
      final siteId = eta.siteId;
      if (siteId != null && eta.profileConfigured) {
        final codes = await _repository.taxCodes(siteId);
        if (isClosed) return;
        emit(state.copyWith(taxCodes: codes));
      }
      final attempts = await _repository.attempts(documentId);
      if (isClosed) return;
      emit(state.copyWith(attempts: attempts));
    } catch (e, st) {
      FlowErrorLog.swallowed('paper-eta', e, st);
    }
  }

  /// Saves the receiver and lines entered on the phone, then re-reads
  /// so the panel shows exactly what the server kept.
  Future<void> save(EtaInvoiceDraft draft) async {
    if (state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      await _repository.save(documentId, draft);
      await _load();
      _notice.show('etaSaved');
    } catch (e, st) {
      FlowErrorLog.swallowed('paper-eta-save', e, st);
      _notice.show('etaActionFailed');
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  Future<void> generate() => _act('generate');
  Future<void> sign() => _act('sign');
  Future<void> submit() => _act('submit');

  Future<void> _act(String action) async {
    if (state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      await _repository.act(documentId, action);
      await _load();
    } catch (e, st) {
      FlowErrorLog.swallowed('paper-eta-$action', e, st);
      _notice.show('etaActionFailed');
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }
}
