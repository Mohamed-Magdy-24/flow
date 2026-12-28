import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/documents/data/offline_paper_cache.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_actions.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_detail.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_live_refresh.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_loader.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_offline_reading.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_reload_queue.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/signature_image_cache.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

export 'package:flow_mobile/features/documents/presentation/cubit/document_detail.dart';

/// The document page's state: one live copy of the paper, re-read
/// while it walks its cycle, plus every change the page can make
/// (see [DocumentActions]).
class DocumentCubit extends Cubit<ResourceState<DocumentDetail>> {
  DocumentCubit(
    DocumentRepository docs,
    ProfileRepository profile,
    NoticeCubit notice,
    this.id, {
    Duration pollInterval = const Duration(seconds: 5),
    bool Function()? isForeground,
    DateTime Function()? clock,
    this.paperCache,
    this.cacheScope,
  }) : _docs = docs,
       _clock = clock ?? DateTime.now,
       super(const ResourceLoading()) {
    _loader = DocumentLoader(
      docs: docs,
      profile: profile,
      id: id,
      clock: _clock,
    );
    _actions = DocumentActions(
      docs: docs,
      notice: notice,
      id: id,
      signatures: _signatures,
      reload: reload,
      isClosed: () => isClosed,
      applyOptimistic: _applyOptimistic,
      rollbackOptimistic: _rollbackOptimistic,
    );
    reload();
    // Live: re-read while in review; settled papers stop ticking.
    _live = DocumentLiveRefresh(
      interval: pollInterval,
      isForeground: isForeground,
      onTick: () {
        final current = state;
        if (current is ResourceLoaded<DocumentDetail> &&
            current.data.doc.isInReview) {
          reload(silent: true);
        }
      },
    )..start();
  }

  final DocumentRepository _docs;
  final OfflinePaperCache? paperCache;

  /// Server + active-site scope for offline copies; a copy read under
  /// another scope is never served here.
  final String Function()? cacheScope;
  final String id;
  late final DocumentLiveRefresh _live;
  final DateTime Function() _clock;
  late final DocumentLoader _loader;
  late final DocumentActions _actions;

  /// The page's actions; the methods below forward to them so the
  /// page talks to the cubit, never to the action runner directly.
  DocumentActions get actions => _actions;

  /// Cached by stage/revision (see [SignatureImageCache]).
  Future<List<int>?> signatureBytes(int stepNo, int revision) =>
      actions.signatureBytes(stepNo, revision);
  Future<void> forward(String userId) => actions.forward(userId);
  Future<void> reassign(Object? v, String u) => actions.reassign(v, u);
  Future<bool> deleteDraft(Object? version) => actions.deleteDraft(version);
  Future<void> breakGlass(String reason) => actions.breakGlass(reason);
  Future<void> transfer(String userId) => actions.transfer(userId);
  Future<void> remind() => actions.remind();
  Future<void> savePaper({required String holder, required String location}) =>
      actions.savePaper(holder: holder, location: location);
  Future<List<int>?> pdfFormBytes(String mode) => actions.pdfFormBytes(mode);
  Future<List<int>?> attachmentsZip() => actions.attachmentsZip();
  Future<void> approve(Object? version, {String? signature}) =>
      actions.approve(version, signature: signature);
  Future<void> returnDocument(Object? version, String comment, String to) =>
      actions.returnDocument(version, comment, to);
  Future<void> uploadAttachment(
    String fileName,
    List<int> bytes, {
    String? slotKey,
  }) => actions.uploadAttachment(fileName, bytes, slotKey: slotKey);
  Future<List<int>?> attachmentBytes(String f) => actions.attachmentBytes(f);

  // A decision showing optimistically (#27): silent ticks must not
  // resurrect its buttons before the server answers.
  bool _decisionInFlight = false;
  Object? _applyOptimistic(String action, {String? to}) {
    final current = state;
    if (isClosed || current is! ResourceLoaded<DocumentDetail>) return null;
    _decisionInFlight = true;
    emit(ResourceLoaded(current.data.optimistic(action, to: to)));
    return current.data;
  }

  void _rollbackOptimistic(Object? previous) {
    _decisionInFlight = false;
    if (!isClosed && previous is DocumentDetail) emit(ResourceLoaded(previous));
  }

  /// Reads never overlap and never emit out of generation order.
  late final _reloads = DocumentReloadQueue(isClosed: () => isClosed);

  /// Signature pictures, fetched once per stage/revision (see cache).
  late final SignatureImageCache _signatures = SignatureImageCache((
    stepNo,
    revision,
  ) async {
    try {
      return await _docs.signatureBytes(id, stepNo, revision);
    } on ApiException {
      return null;
    }
  });

  /// The account's capabilities, known as soon as the profile has
  /// loaded, even when the document itself is refused.
  DocumentCapabilitiesDto capabilities = const DocumentCapabilitiesDto();

  @override
  Future<void> close() {
    _live.dispose();
    _reloads.dispose();
    _signatures.clear();
    return super.close();
  }

  /// Re-reads the document; [silent] keeps the page up (live refresh).
  Future<void> reload({bool silent = false}) {
    if (silent && _decisionInFlight) return Future.value();
    if (!silent) _decisionInFlight = false;
    return _reloads.reload(silent: silent, read: _read);
  }

  bool _isCurrent(int generation) => _reloads.isCurrent(generation);

  Future<void> _read(bool silent, int generation) async {
    if (!silent && _isCurrent(generation)) {
      emit(const ResourceLoading());
    }
    try {
      final detail = await _loader.read(
        onCapabilities: (capabilities) => this.capabilities = capabilities,
      );
      if (_isCurrent(generation)) emit(ResourceLoaded(detail));
      // Not awaited: caching must not hold the reload queue (a silent
      // tick coalescing into this read would skip its own refresh).
      unawaited(_offline.remember(detail));
    } catch (e) {
      if (!_isCurrent(generation)) return;
      final current = state;
      if (silent && current is ResourceLoaded<DocumentDetail>) {
        // A failed live refresh keeps the copy on screen and marks it
        // stale, so the page can say so instead of looking current.
        if (!current.data.isStale) {
          emit(ResourceLoaded(current.data.copyWithStaleSince(_clock())));
        }
      } else {
        // Offline reading (#57): a cached copy stands in, marked stale.
        final cached = await _offline.cachedDetail(e, capabilities);
        if (cached != null && _isCurrent(generation)) {
          emit(ResourceLoaded(cached));
        } else if (!silent && _isCurrent(generation)) {
          emit(ResourceFailed(Failure.from(e)));
        }
      }
    }
  }

  DocumentOfflineReading get _offline => DocumentOfflineReading(
    cache: paperCache,
    scope: cacheScope,
    id: id,
    clock: _clock,
  );
}
