import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/idempotency.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/signature_image_cache.dart';

/// Every change the document page can make, run one at a time: a
/// double tap while an action is in flight is dropped here, and the
/// idempotency key each action carries makes the server replay a
/// retry instead of deciding the paper twice.
class DocumentActions {
  DocumentActions({
    required this._docs,
    required this._notice,
    required this.id,
    required this._signatures,
    required this._reload,
    required this._isClosed,
  });

  final DocumentRepository _docs;
  final NoticeCubit _notice;
  final String id;
  final SignatureImageCache _signatures;
  final Future<void> Function() _reload;
  final bool Function() _isClosed;

  bool _acting = false;
  final _actionKeys = <String, String>{};

  String _keyFor(String action, Object? version, [String extra = '']) =>
      _actionKeys.putIfAbsent('$action@$version#$extra', newIdempotencyKey);

  bool get isClosed => _isClosed();

  Future<void> reload() => _reload();

  /// Cached by stage/revision: timeline rebuilds during the live
  /// refresh do not re-download a signature already fetched.
  Future<List<int>?> signatureBytes(int stepNo, int revision) =>
      _signatures.bytes(stepNo, revision);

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
      final count = await _docs.remind(id);
      if (!isClosed) _notice.show('g.reminded', args: {'count': '$count'});
    } catch (e) {
      if (!isClosed) _notice.fail(e);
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
      if (!isClosed) _notice.show('paperSaved');
      if (!isClosed) await reload();
    } catch (e) {
      if (!isClosed) _notice.fail(e);
    }
  }

  Future<List<int>?> pdfFormBytes(String mode) async {
    try {
      return await _docs.pdfFormBytes(id, mode);
    } catch (e) {
      if (!isClosed) _notice.fail(e);
      return null;
    }
  }

  Future<List<int>?> attachmentsZip() async {
    try {
      return await _docs.attachmentsZip(id);
    } catch (e) {
      if (!isClosed) _notice.fail(e);
      return null;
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
      if (!isClosed) _notice.show('approved');
    } catch (e) {
      if (!isClosed) {
        _notice.show(
          e is ApiException && e.status == 409
              ? 'changed'
              : Failure.from(e).messageKey,
        );
      }
    } finally {
      _acting = false;
    }
    if (!isClosed) await reload();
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
      if (!isClosed) _notice.show(okKey);
      if (leave) return true;
    } catch (e) {
      if (!isClosed) _notice.fail(e);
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
      if (!isClosed) _notice.show('attachmentsUploaded');
    } catch (e) {
      if (!isClosed) _notice.fail(e);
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
      if (!isClosed) _notice.fail(e);
      return null;
    }
  }
}
