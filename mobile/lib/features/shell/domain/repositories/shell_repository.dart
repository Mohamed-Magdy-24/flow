import 'package:flow_mobile/core/utils/json.dart';

/// The lists the shell can show.
enum ShellView { home, mine, approvals, all, notifications, messages }

/// The numbers beside the drawer items and the bell.
class ShellCounts {
  const ShellCounts({this.unread = 0, this.inbox = 0, this.mine = 0, this.messages = 0, this.requests = 0});
  final int unread, inbox, mine, messages, requests;
}

abstract interface class ShellRepository {
  Future<List<JsonMap>> documentTypes();

  /// Each count is optional: a failure counts as zero so the shell stays usable.
  Future<ShellCounts> counts({required bool approver, required bool manageRequests});

  /// Items of one list. [query] filters the document lists only.
  Future<List<JsonMap>> list(ShellView view, {String query = '', String status = '', String type = '', String sort = ''});
  Future<void> markNotificationRead(String id);
  Future<void> markAllNotificationsRead();
  Future<void> logout();

  String? get activeSite;
  set activeSite(String? siteId);
}
