import 'package:flow_mobile/core/utils/json.dart';

/// The lists the shell can show; each carries its title's translation key.
enum ShellView {
  home('navHome'),
  mine('navMine'),
  approvals('navApprovals'),
  all('navAll'),
  notifications('navNotifications'),
  messages('inboxTitle');

  const ShellView(this.labelKey);
  final String labelKey;
}

/// The numbers beside the drawer items and the bell.
class ShellCounts {
  const ShellCounts({
    this.unread = 0,
    this.inbox = 0,
    this.mine = 0,
    this.messages = 0,
    this.requests = 0,
    this.pendingChanges = 0,
  });
  final int unread, inbox, mine, messages, requests, pendingChanges;

  @override
  bool operator ==(Object other) =>
      other is ShellCounts &&
      unread == other.unread &&
      inbox == other.inbox &&
      mine == other.mine &&
      messages == other.messages &&
      requests == other.requests &&
      pendingChanges == other.pendingChanges;

  @override
  int get hashCode =>
      Object.hash(unread, inbox, mine, messages, requests, pendingChanges);
}

abstract interface class ShellRepository {
  Future<List<PayloadDto>> documentTypes();

  /// Each count is optional: a failure counts as zero so the shell stays usable.
  Future<ShellCounts> counts({
    required bool approver,
    required bool manageRequests,
    bool checkPendingChanges = false,
  });

  /// Items of one list. [query] filters the document lists only. [filters] carries the
  /// rest of the document-filter vocabulary (dates, amounts, creator, handler, factory),
  /// keyed exactly as the API names them.
  Future<List<PayloadDto>> list(
    ShellView view, {
    String query = '',
    String status = '',
    String type = '',
    String sort = '',
    Map<String, String> filters = const {},
  });

  /// Colleagues the creator and handler pickers offer.
  Future<List<PayloadDto>> directory();

  /// Saved filters: the reader's own, and the ones shared with them (read-only).
  Future<List<PayloadDto>> savedFilters();
  Future<void> createSavedFilter(String name, Map<String, String> params);
  Future<void> updateSavedFilter(
    String id, {
    String? name,
    Map<String, String>? params,
  });
  Future<void> shareSavedFilter(String id, Map<String, String> body);
  Future<void> unshareSavedFilter(String id, String shareId);
  Future<void> deleteSavedFilter(String id);

  /// Live pings when a notification lands; the shell refetches its counters.
  Stream<void> realtimePings();
  Future<void> markNotificationRead(String id);
  Future<void> markAllNotificationsRead();
  Future<void> logout();

  String? get activeSite;
  set activeSite(String? siteId);
}
