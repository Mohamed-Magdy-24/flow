/// Where a tapped push notification should land inside Flow.
///
/// The payload is server-supplied data, so it is treated as untrusted: only a
/// document id in the shape Flow itself mints, or the notifications list, is
/// ever honoured. Anything else (an external URL, a path with traversal, an
/// unknown screen) falls back to the notifications list instead of being
/// followed.
class PushTarget {
  const PushTarget({this.documentId});

  /// The document to open, or null for the notifications list.
  final String? documentId;

  bool get isNotifications => documentId == null;

  @override
  bool operator ==(Object other) =>
      other is PushTarget && other.documentId == documentId;

  @override
  int get hashCode => documentId.hashCode;

  @override
  String toString() => 'PushTarget(documentId: $documentId)';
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

  for (final key in const ['documentId', 'document_id', 'docId']) {
    final id = _cleanId(map[key]);
    if (id != null) return PushTarget(documentId: id);
  }
  for (final key in const ['route', 'url', 'path']) {
    final target = _fromRoute(map[key]);
    if (target != null) return target;
  }
  final nested = _asMap(map['data']);
  if (nested != null && !identical(nested, map)) return parsePushTarget(nested);
  return const PushTarget();
}

Map<Object?, Object?>? _asMap(Object? value) =>
    value is Map ? value.cast<Object?, Object?>() : null;

String? _cleanId(Object? value) {
  if (value is! String) return null;
  final id = value.trim();
  return _documentId.hasMatch(id) ? id : null;
}

PushTarget? _fromRoute(Object? value) {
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
    if (id != null) return PushTarget(documentId: id);
  }
  return const PushTarget();
}
