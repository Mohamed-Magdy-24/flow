import 'dart:async';

import 'package:flutter/widgets.dart' show AppLifecycleState, WidgetsBinding;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_actions.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_detail.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_loader.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_reload_queue.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/signature_image_cache.dart';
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
  }) : _docs = docs,
       _isForeground = isForeground ?? _appInForeground,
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
    );
    reload();
    // Live: while the paper walks its cycle, re-read it every few
    // seconds so the strip, percentages and timeline move the moment a
    // real transition happens, whoever decided it. A settled paper
    // stops being polled; there is no replay or simulated playback
    // anywhere. Polling pauses while the app is in the background, and
    // a tick that lands while a read is already running is coalesced
    // into it (see [reload]) instead of stacking overlapping reads.
    _live = Timer.periodic(pollInterval, (_) {
      if (!_isForeground()) return;
      final current = state;
      if (current is ResourceLoaded<DocumentDetail> &&
          current.data.doc.value('status') == 'IN_REVIEW') {
        reload(silent: true);
      }
    });
  }

  /// The app counts as foreground only while resumed; a null lifecycle
  /// (no binding yet, tests) must not silently stop the live refresh.
  static bool _appInForeground() {
    final lifecycle = WidgetsBinding.instance.lifecycleState;
    return lifecycle == null || lifecycle == AppLifecycleState.resumed;
  }

  final DocumentRepository _docs;
  final String id;
  Timer? _live;
  final bool Function() _isForeground;
  final DateTime Function() _clock;
  late final DocumentLoader _loader;
  late final DocumentActions _actions;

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
  PayloadDto capabilities = const PayloadDto.empty();

  @override
  Future<void> close() {
    _live?.cancel();
    _reloads.dispose();
    _signatures.clear();
    return super.close();
  }

  /// Re-reads the document. [silent] re-reads without blanking the
  /// page: the live refresh behind a walking paper. Overlapping
  /// requests are coalesced or queued by [DocumentReloadQueue].
  Future<void> reload({bool silent = false}) =>
      _reloads.reload(silent: silent, read: _read);

  bool _isCurrent(int generation) => _reloads.isCurrent(generation);

  Future<void> _read(bool silent, int generation) async {
    if (!silent && _isCurrent(generation)) {
      emit(const ResourceLoading());
    }
    try {
      final detail = await _loader.read(
        onCapabilities: (eff) => capabilities = eff,
      );
      if (_isCurrent(generation)) emit(ResourceLoaded(detail));
    } catch (e) {
      if (!_isCurrent(generation)) return;
      final current = state;
      if (silent && current is ResourceLoaded<DocumentDetail>) {
        // A failed live refresh keeps the copy on screen and marks it
        // stale, so the page can say so instead of looking current.
        if (!current.data.isStale) {
          emit(ResourceLoaded(current.data.copyWithStaleSince(_clock())));
        }
      } else if (!silent) {
        emit(ResourceFailed(Failure.from(e)));
      }
    }
  }

  /// Cached by stage/revision: timeline rebuilds during the live
  /// refresh do not re-download a signature already fetched.
  Future<List<int>?> signatureBytes(int stepNo, int revision) =>
      _actions.signatureBytes(stepNo, revision);
  Future<void> forward(String userId) => _actions.forward(userId);
  Future<void> reassign(Object? version, String userId) =>
      _actions.reassign(version, userId);
  Future<bool> deleteDraft(Object? version) => _actions.deleteDraft(version);
  Future<void> breakGlass(String reason) => _actions.breakGlass(reason);
  Future<void> transfer(String userId) => _actions.transfer(userId);
  Future<void> remind() => _actions.remind();
  Future<void> savePaper({required String holder, required String location}) =>
      _actions.savePaper(holder: holder, location: location);
  Future<List<int>?> pdfFormBytes(String mode) => _actions.pdfFormBytes(mode);
  Future<List<int>?> attachmentsZip() => _actions.attachmentsZip();
  Future<void> approve(Object? version, {String? signature}) =>
      _actions.approve(version, signature: signature);
  Future<void> returnDocument(Object? version, String comment, String to) =>
      _actions.returnDocument(version, comment, to);
  Future<void> uploadAttachment(
    String fileName,
    List<int> bytes, {
    String? slotKey,
  }) => _actions.uploadAttachment(fileName, bytes, slotKey: slotKey);
  Future<List<int>?> attachmentBytes(String fileId) =>
      _actions.attachmentBytes(fileId);
}
