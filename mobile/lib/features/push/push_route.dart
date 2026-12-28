/// Where a tapped push notification should land inside Flow.
///
/// The payload is server-supplied data, so it is treated as untrusted: only a
/// document id in the shape Flow itself mints, or the notifications list, is
/// ever honoured. Anything else (an external URL, a path with traversal, an
/// unknown screen) falls back to the notifications list instead of being
/// followed.
class PushTarget {
  const PushTarget({this.documentId, this.action});

  /// The document to open, or null for the notifications list.
  final String? documentId;

  /// Approve/return chosen on the notification button (#36), when present.
  /// The paper opens and the decision is confirmed there; this only names
  /// what the person tapped, it never decides by itself.
  final String? action;

  bool get isNotifications => documentId == null;

  @override
  bool operator ==(Object other) =>
      other is PushTarget &&
      other.documentId == documentId &&
      other.action == action;

  @override
  int get hashCode => Object.hash(documentId, action);

  @override
  String toString() => 'PushTarget(documentId: $documentId, action: $action)';
}

final _documentId = RegExp(r'^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$');

/// Parses an FCM data payload (or the map the native side forwards from a
/// notification tap) into a [PushTarget]. Accepted shapes:
///
/// * `documentId` / `document_id` / `docId`: the document to open.
/// * `route` / `url` / `path`: `/documents/<id>`, `documents/<id>`,
///   `flow://documents/<id>`, or `/notifications`.
///
/// A nested `data` map is unwrapped one level. Unknown or malformed values
/// land on the notifications list.
PushTarget parsePushTarget(Object? payload) {
  final map = _asMap(payload);
  if (map == null) return const PushTarget();

  final rawAction = map[_NotificationActionKey.notificationAction.wire];
  final action = rawAction == 'approve' || rawAction == 'return'
      ? rawAction as String
      : null;
  for (final key in _DocumentIdKey.values) {
    final id = _cleanId(map[key.wire]);
    if (id != null) return PushTarget(documentId: id, action: action);
  }
  for (final key in _RouteKey.values) {
    final target = _fromRoute(map[key.wire], action: action);
    if (target != null) return target;
  }
  final nested = _asMap(map[_dataKey]);
  if (nested != null && !identical(nested, map)) return parsePushTarget(nested);
  return const PushTarget();
}

/// The payload key that may carry the tapped notification action.
enum _NotificationActionKey {
  notificationAction('notificationAction');

  const _NotificationActionKey(this.wire);
  final String wire;
}

/// The payload keys that may carry the document id, in priority order.
enum _DocumentIdKey {
  documentId('documentId'),
  documentIdSnake('document_id'),
  docId('docId');

  const _DocumentIdKey(this.wire);
  final String wire;
}

/// The payload keys that may carry a route, in priority order.
enum _RouteKey {
  route('route'),
  url('url'),
  path('path');

  const _RouteKey(this.wire);
  final String wire;
}

const _dataKey = 'data';

Map<Object?, Object?>? _asMap(Object? value) =>
    value is Map ? value.cast<Object?, Object?>() : null;

String? _cleanId(Object? value) {
  if (value is! String) return null;
  final id = value.trim();
  return _documentId.hasMatch(id) ? id : null;
}

PushTarget? _fromRoute(Object? value, {String? action}) {
  if (value is! String) return null;
  var route = value.trim();
  if (route.isEmpty) return null;
  // Only Flow's own scheme, never an arbitrary external URL.
  if (route.startsWith('flow://')) {
    route = route.substring('flow://'.length);
  } else if (route.contains('://')) {
    return const PushTarget();
  }
  // A query or fragment is not part of a screen name; drop it rather than
  // letting it smuggle a second meaning into the id.
  route = route.split('?').first.split('#').first;
  final segments = route
      .split('/')
      .where((s) => s.isNotEmpty)
      .toList(growable: false);
  if (segments.length == 1 && segments.single == 'notifications') {
    return const PushTarget();
  }
  if (segments.length == 2 && segments.first == 'documents') {
    String decoded;
    try {
      decoded = Uri.decodeComponent(segments[1]);
    } on ArgumentError {
      return const PushTarget();
    }
    final id = _cleanId(decoded);
    if (id != null) return PushTarget(documentId: id, action: action);
  }
  return const PushTarget();
}
