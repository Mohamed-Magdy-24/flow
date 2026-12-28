import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/portal/domain/entities/portal_rows.dart';
import 'package:flow_mobile/features/portal/domain/repositories/portal_repository.dart';

/// The Portal connections this person holds. Signing in and disconnecting
/// reload the list; failures are said through the notice, never swallowed.
class PortalCubit extends ResourceCubit<List<PortalConnectionRow>> {
  PortalCubit(PortalRepository repo, this._notice)
    : _repo = repo,
      super(repo.connections);
  final PortalRepository _repo;
  final NoticeCubit _notice;

  Future<bool> connect({
    required String username,
    required String password,
    required String environment,
  }) async {
    try {
      await _repo.connect(
        username: username,
        password: password,
        environment: environment,
      );
      _notice.show('portal.connected');
      await reload();
      return true;
    } catch (e) {
      _notice.fail(e);
      return false;
    }
  }

  Future<void> disconnect(String id) async {
    try {
      await _repo.disconnect(id);
      _notice.show('portal.disconnected');
      await reload();
    } catch (e) {
      _notice.fail(e);
    }
  }

  Future<List<PortalPaperRow>?> papers(
    String id, {
    String? query,
    String? type,
    String? from,
    String? to,
  }) async {
    try {
      return await _repo.papers(
        id,
        query: query,
        type: type,
        from: from,
        to: to,
      );
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }

  Future<List<int>?> paperPdf(String id, String uuid) async {
    try {
      return await _repo.paperPdf(id, uuid);
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }

  /// Accept, reject or cancel a portal paper from inside Flow. The list is
  /// re-read by the screen afterwards, so what it shows is the portal's own
  /// state, not a guess made here.
  Future<bool> act(
    String id,
    String uuid, {
    required String action,
    String? reason,
  }) async {
    try {
      await _repo.act(id, uuid, action: action, reason: reason);
      _notice.show('portal.actionDone');
      return true;
    } catch (e) {
      _notice.fail(e);
      return false;
    }
  }
}
