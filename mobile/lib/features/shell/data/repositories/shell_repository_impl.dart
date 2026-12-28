import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/shell/domain/entities/document_filter_params.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/global_search_hit_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';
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
  Future<List<ShellDocumentTypeDto>> documentTypes() async =>
      (await _api.getDto(ApiPaths.documentTypes))
          .list('items')
          .map(ShellDocumentTypeDto.fromPayload)
          .toList();

  /// One counter answer. A missing or non-numeric count reads as zero
  /// so the shell stays usable; the server still decides the number.
  Future<int> _count(String path, String key) async {
    try {
      final value = (await _api.getDto(path)).value(key);
      return value is num ? value.toInt() : 0;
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
  Future<List<ShellListItemDto>> list(
    ShellView view, {
    String query = '',
    String status = '',
    String type = '',
    String sort = '',
    DocumentFilterParams filters = const DocumentFilterParams.empty(),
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
    return (await _api.getDto(path))
        .list('items')
        .map((row) => ShellListItemDto.fromPayload(view, row))
        .toList();
  }

  @override
  Future<List<GlobalSearchHitDto>> globalSearch(
    String query, {
    required bool ar,
  }) async => [
    for (final item in (await _api.getDto(
      ApiPaths.globalSearch(query),
    )).list('items'))
      GlobalSearchHitDto.fromPayload(item, ar: ar),
  ];

  @override
  Future<List<ShellPersonDto>> directory() async =>
      (await _api.getDto(ApiPaths.directory))
          .list('items')
          .map(ShellPersonDto.fromPayload)
          .toList();

  @override
  Future<List<ShellSavedFilterDto>> savedFilters() async =>
      (await _api.getDto(ApiPaths.savedFilters))
          .list('items')
          .map(ShellSavedFilterDto.fromPayload)
          .toList();

  @override
  Future<void> createSavedFilter(String name, DocumentFilterParams params) =>
      _api.post(ApiPaths.savedFilters, {
        'name': name,
        'params': params.toJson(),
      });

  @override
  Future<void> updateSavedFilter(
    String id, {
    String? name,
    DocumentFilterParams? params,
  }) => _api.patch(ApiPaths.savedFilter(id), {
    'name': ?name,
    'params': ?params?.toJson(),
  });

  @override
  Future<void> shareSavedFilter(String id, ShellFilterShareRequestDto share) =>
      _api.post(ApiPaths.savedFilterShares(id), share.toJson());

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
  Future<void> actOnNotification(
    String id, {
    required String action,
    required int version,
    String? comment,
  }) => _api.post(ApiPaths.notificationAct(id), {
    'action': action,
    'version': version,
    if (comment != null && comment.trim().isNotEmpty) 'comment': comment.trim(),
  });

  @override
  Future<BulkApproveResultDto> bulkApprove(
    List<BulkApproveSelectionDto> selected,
  ) async => BulkApproveResultDto.fromPayload(
    await _api.postDto('/documents/bulk-approve', {
      'items': [
        for (final row in selected) {'id': row.id, 'version': row.version},
      ],
    }),
  );

  @override
  Future<void> logout() => _api.logout();
}
