import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/idempotency.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// Everything the document page draws: the document, custody data (only for accounts that hold tracking) and the account's capabilities.
class DocumentDetail {
  const DocumentDetail(
    this.doc,
    this.paper,
    this.trail,
    this.canPaper,
    this.eff,
    this.attachments,
    this.links,
  );
  final JsonMap doc;
  final JsonMap? paper;
  final List<dynamic>? trail;
  final bool canPaper;
  final JsonMap eff;
  final List<dynamic> attachments;

  /// Parents and children in the paper tree; empty when it stands alone.
  final JsonMap? links;
}

class DocumentCubit extends Cubit<ResourceState<DocumentDetail>> {
  DocumentCubit(this._docs, this._profile, this._notice, this.id)
    : super(const ResourceLoading()) {
    reload();
    // Live: while the paper walks its cycle, re-read it every few seconds so the strip,
    // percentages and timeline move the moment a real transition happens, whoever decided it.
    // A settled paper stops being polled; there is no replay or simulated playback anywhere.
    _live = Timer.periodic(const Duration(seconds: 5), (_) {
      final current = state;
      if (current is ResourceLoaded<DocumentDetail> &&
          current.data.doc['status'] == 'IN_REVIEW') {
        reload(silent: true);
      }
    });
  }
  Timer? _live;

  @override
  Future<void> close() {
    _live?.cancel();
    return super.close();
  }

  /// One change at a time: a double tap while an action is in flight is
  /// dropped here, and the idempotency key each action carries makes the
  /// server replay a retry instead of deciding the paper twice.
  bool _acting = false;
  final _actionKeys = <String, String>{};

  String _keyFor(String action, Object? version, [String extra = '']) =>
      _actionKeys.putIfAbsent('$action@$version#$extra', newIdempotencyKey);

  final DocumentRepository _docs;
  final ProfileRepository _profile;
  final NoticeCubit _notice;
  final String id;

  /// The account's capabilities, known as soon as the profile has loaded, even when the document itself is refused.
  JsonMap capabilities = const {};

  /// [silent] re-reads without blanking the page: the live refresh behind a walking paper.
  Future<void> reload({bool silent = false}) async {
    if (!silent) emit(const ResourceLoading());
    try {
      final me = await _profile.me();
      final eff =
          (me['effective'] as Map<String, dynamic>?) ??
          const <String, dynamic>{};
      capabilities = eff;
      final doc = await _docs.get(id);
      JsonMap? paper;
      List<dynamic>? trail;
      // Shown only when the account holds the capability; the server enforces it too.
      if (eff['tracking'] == true) {
        paper = await _docs.paper(id);
        trail = await _docs.trail(id);
      }
      // The panel and the tree are additions to the page: when the server refuses one, the paper
      // still opens and says nothing it cannot back up, instead of showing an empty card.
      List<dynamic> attachments = const [];
      JsonMap? links;
      try {
        attachments = await _docs.attachments(id);
      } catch (e, st) {
        FlowErrorLog.swallowed('document:attachments', e, st);
        attachments = const [];
      }
      try {
        links = await _docs.links(id);
      } catch (e, st) {
        FlowErrorLog.swallowed('document:links', e, st);
        links = null;
      }
      if (!isClosed) {
        emit(
          ResourceLoaded(
            DocumentDetail(
              doc,
              paper,
              trail,
              eff['trackingPaper'] == true,
              eff,
              attachments,
              links,
            ),
          ),
        );
      }
    } catch (e) {
      // A failed live refresh keeps the state already on screen; the next tick retries.
      if (!isClosed && !silent) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> approve(Object? version, {String? signature}) async {
    if (_acting) return;
    _acting = true;
    try {
      await _docs.approve(
        id,
        version,
        signature: signature,
        idempotencyKey: _keyFor('approve', version),
      );
      _notice.show('approved');
    } catch (e) {
      _notice.show(
        e is ApiException && e.status == 409
            ? 'changed'
            : Failure.from(e).messageKey,
      );
    } finally {
      _acting = false;
    }
    await reload();
  }

  /// Runs one change and refreshes the page. Returns true when [leave] is set and the change went through, so the screen can close.
  Future<bool> _run(
    Future<void> Function() job,
    String okKey, {
    bool leave = false,
  }) async {
    if (_acting) return false;
    _acting = true;
    try {
      await job();
      _notice.show(okKey);
      if (leave) return true;
    } catch (e) {
      _notice.fail(e);
    } finally {
      _acting = false;
    }
    if (!isClosed) await reload();
    return false;
  }

  /// Sends the paper back with a reason: to its writer, or to the accounts admin.
  Future<void> returnDocument(Object? version, String comment, String to) =>
      _run(
        () => _docs.returnDocument(
          id,
          version,
          comment,
          to,
          idempotencyKey: _keyFor('return', version, '$to:$comment'),
        ),
        'g.returned',
      );

  /// Adds one file to the paper, then refreshes so the list shows it.
  Future<void> uploadAttachment(
    String fileName,
    List<int> bytes, {
    String? slotKey,
  }) async {
    if (_acting) return;
    _acting = true;
    try {
      await _docs.uploadAttachment(id, fileName, bytes, slotKey: slotKey);
      _notice.show('attachmentsUploaded');
    } catch (e) {
      _notice.fail(e);
    } finally {
      _acting = false;
    }
    if (!isClosed) await reload();
  }

  /// One attachment's bytes, or null (reason shown) when the download failed.
  Future<List<int>?> attachmentBytes(String fileId) async {
    try {
      return await _docs.attachmentBytes(fileId);
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }

  Future<List<int>?> signatureBytes(int stepNo, int revision) async {
    try {
      return await _docs.signatureBytes(id, stepNo, revision);
    } on ApiException {
      return null;
    }
  }

  Future<void> forward(String userId) =>
      _run(() => _docs.forward(id, userId), 'g.forwarded');
  Future<void> reassign(Object? version, String userId) =>
      _run(() => _docs.reassign(id, version, userId), 'g.reassigned');
  Future<bool> deleteDraft(Object? version) =>
      _run(() => _docs.deleteDraft(id, version), 'g.deleted', leave: true);
  Future<void> breakGlass(String reason) =>
      _run(() => _docs.breakGlass(id, reason), 'g.glassOpened');
  Future<void> transfer(String userId) =>
      _run(() => _docs.transfer(id, userId), 'g.transferred');

  Future<void> remind() async {
    try {
      _notice.show('g.reminded', args: {'count': '${await _docs.remind(id)}'});
    } catch (e) {
      _notice.fail(e);
    }
  }

  Future<void> savePaper({
    required String holder,
    required String location,
  }) async {
    try {
      await _docs.savePaper(
        id,
        holder: holder.trim().isEmpty ? null : holder.trim(),
        location: location.trim().isEmpty ? null : location.trim(),
      );
      _notice.show('paperSaved');
      await reload();
    } catch (e) {
      _notice.fail(e);
    }
  }

  /// The paper on its printed PDF form (full or inputs-only), or null when it cannot be rendered.
  Future<List<int>?> pdfFormBytes(String mode) async {
    try {
      return await _docs.pdfFormBytes(id, mode);
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }

  /// The zip of all attachments, or null (reason shown) when the download failed.
  Future<List<int>?> attachmentsZip() async {
    try {
      return await _docs.attachmentsZip(id);
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }
}
