part of '../document_cubit.dart';

extension _DocumentCubitActions on DocumentCubit {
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

  Future<List<int>?> pdfFormBytes(String mode) async {
    try {
      return await _docs.pdfFormBytes(id, mode);
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }

  Future<List<int>?> attachmentsZip() async {
    try {
      return await _docs.attachmentsZip(id);
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }
}
