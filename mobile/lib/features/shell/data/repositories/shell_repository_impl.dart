import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/shell/data/dtos/shell_count_dto.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class ShellRepositoryImpl implements ShellRepository {
  ShellRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  String? get activeSite => _api.activeSite;

  @override
  set activeSite(String? siteId) => _api.activeSite = siteId;

  @override
  Stream<void> realtimePings() => _api.realtimePings();

  @override
  Future<List<PayloadDto>> documentTypes() async =>
      (await _api.getDto(ApiPaths.documentTypes)).list('items');

  Future<int> _count(String path, String key) async {
    try {
      return ShellCountDto.fromPayload(await _api.getDto(path), key).count;
    } catch (_) {
      return 0;
    }
  }

  @override
  Future<ShellCounts> counts({
    required bool approver,
    required bool manageRequests,
    bool checkPendingChanges = false,
  }) async => ShellCounts(
    unread: await _count(ApiPaths.notificationsUnread, 'unread'),
    inbox: approver ? await _count(ApiPaths.inboxCount, 'total') : 0,
    mine: await _count(ApiPaths.mineAnyCount, 'total'),
    messages: await _count(ApiPaths.conversations, 'unreadTotal'),
    requests: manageRequests
        ? await _count(ApiPaths.accessRequestsList, 'pending')
        : 0,
    pendingChanges: checkPendingChanges
        ? await _count(ApiPaths.privilegeChanges(), 'pending')
        : 0,
  );

  @override
  Future<List<PayloadDto>> list(
    ShellView view, {
    String query = '',
    String status = '',
    String type = '',
    String sort = '',
    Map<String, String> filters = const {},
  }) async {
    final parts = [
      if (query.isNotEmpty) 'q=${Uri.encodeQueryComponent(query)}',
      if (status.isNotEmpty) 'status=${Uri.encodeQueryComponent(status)}',
      if (type.isNotEmpty) 'type=${Uri.encodeQueryComponent(type)}',
      if (sort.isNotEmpty) 'sort=${Uri.encodeQueryComponent(sort)}',
      for (final e in filters.entries)
        if (e.value.isNotEmpty) '${e.key}=${Uri.encodeQueryComponent(e.value)}',
    ];
    final q = parts.isEmpty ? '' : '&${parts.join('&')}';
    final path = switch (view) {
      ShellView.home => ApiPaths.mineList(''),
      ShellView.mine => ApiPaths.mineList(q),
      ShellView.all => ApiPaths.visibleList(q),
      ShellView.approvals => ApiPaths.inbox,
      ShellView.notifications => ApiPaths.notificationList,
      ShellView.messages => ApiPaths.conversations,
    };
    return (await _api.getDto(path)).list('items');
  }

  @override
  Future<List<PayloadDto>> directory() async =>
      (await _api.getDto(ApiPaths.directory)).list('items');

  @override
  Future<List<PayloadDto>> savedFilters() async =>
      (await _api.getDto(ApiPaths.savedFilters)).list('items');

  @override
  Future<void> createSavedFilter(String name, Map<String, String> params) =>
      _api.post(ApiPaths.savedFilters, {'name': name, 'params': params});

  @override
  Future<void> updateSavedFilter(
    String id, {
    String? name,
    Map<String, String>? params,
  }) =>
      _api.patch(ApiPaths.savedFilter(id), {'name': ?name, 'params': ?params});

  @override
  Future<void> shareSavedFilter(String id, Map<String, String> body) =>
      _api.post(ApiPaths.savedFilterShares(id), body);

  @override
  Future<void> unshareSavedFilter(String id, String shareId) =>
      _api.delete(ApiPaths.savedFilterShare(id, shareId));

  @override
  Future<void> deleteSavedFilter(String id) =>
      _api.delete(ApiPaths.savedFilter(id));

  @override
  Future<void> markNotificationRead(String id) =>
      _api.post(ApiPaths.notificationRead(id), {});

  @override
  Future<void> markAllNotificationsRead() =>
      _api.post(ApiPaths.notificationsReadAll, {});

  @override
  Future<void> logout() => _api.logout();
}
