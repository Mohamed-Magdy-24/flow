import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// Everything the document page draws: the document, custody data (only for accounts that hold tracking) and the account's capabilities.
class DocumentDetail {
  const DocumentDetail(this.doc, this.paper, this.trail, this.canPaper, this.eff);
  final JsonMap doc;
  final JsonMap? paper;
  final List<dynamic>? trail;
  final bool canPaper;
  final JsonMap eff;
}

class DocumentCubit extends Cubit<ResourceState<DocumentDetail>> {
  DocumentCubit(this._docs, this._profile, this._notice, this.id) : super(const ResourceLoading()) {
    reload();
  }
  final DocumentRepository _docs;
  final ProfileRepository _profile;
  final NoticeCubit _notice;
  final String id;

  /// The account's capabilities, known as soon as the profile has loaded, even when the document itself is refused.
  JsonMap capabilities = const {};

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final me = await _profile.me();
      final eff = (me['effective'] as Map<String, dynamic>?) ?? const <String, dynamic>{};
      capabilities = eff;
      final doc = await _docs.get(id);
      JsonMap? paper;
      List<dynamic>? trail;
      // Shown only when the account holds the capability; the server enforces it too.
      if (eff['tracking'] == true) {
        paper = await _docs.paper(id);
        trail = await _docs.trail(id);
      }
      if (!isClosed) emit(ResourceLoaded(DocumentDetail(doc, paper, trail, eff['trackingPaper'] == true, eff)));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> approve(Object? version) async {
    try {
      await _docs.approve(id, version);
      _notice.show('approved');
    } catch (e) {
      _notice.show(e is ApiException && e.status == 409 ? 'changed' : Failure.from(e).messageKey);
    }
    await reload();
  }

  /// Runs one change and refreshes the page. Returns true when [leave] is set and the change went through, so the screen can close.
  Future<bool> _run(Future<void> Function() job, String okKey, {bool leave = false}) async {
    try {
      await job();
      _notice.show(okKey);
      if (leave) return true;
    } catch (e) {
      _notice.fail(e);
    }
    if (!isClosed) await reload();
    return false;
  }

  Future<void> forward(String userId) => _run(() => _docs.forward(id, userId), 'g.forwarded');
  Future<void> reassign(Object? version, String userId) => _run(() => _docs.reassign(id, version, userId), 'g.reassigned');
  Future<bool> deleteDraft(Object? version) => _run(() => _docs.deleteDraft(id, version), 'g.deleted', leave: true);
  Future<void> breakGlass(String reason) => _run(() => _docs.breakGlass(id, reason), 'g.glassOpened');
  Future<void> transfer(String userId) => _run(() => _docs.transfer(id, userId), 'g.transferred');

  Future<void> remind() async {
    try {
      _notice.show('g.reminded', args: {'count': '${await _docs.remind(id)}'});
    } catch (e) {
      _notice.fail(e);
    }
  }

  Future<void> savePaper({required String holder, required String location}) async {
    try {
      await _docs.savePaper(id, holder: holder.trim().isEmpty ? null : holder.trim(), location: location.trim().isEmpty ? null : location.trim());
      _notice.show('paperSaved');
      await reload();
    } catch (e) {
      _notice.fail(e);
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
