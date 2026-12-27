/// Approve-from-notification, WhatsApp link, setup and report helpers for
/// mobile. Payloads from the server are untrusted: only Flow's own ids and
/// the two known actions are honoured.
enum NotificationDecision { approve, returnPaper }

class NotificationActionRequest {
  const NotificationActionRequest({
    required this.notificationId,
    required this.decision,
    required this.version,
    this.comment,
  });

  final String notificationId;
  final NotificationDecision decision;
  final int version;
  final String? comment;

  String get path => '/notifications/$notificationId/act';

  Map<String, Object?> get body => {
    'action': decision == NotificationDecision.approve ? 'approve' : 'return',
    'version': version,
    if (comment != null && comment!.trim().isNotEmpty)
      'comment': comment!.trim(),
  };
}

final _idShape = RegExp(r'^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$');

/// Actions a push/inbox notification may offer, from its server payload.
List<NotificationDecision> notificationDecisions(Object? payload) {
  if (payload is! Map) return const [];
  final category = payload['category'];
  final documentId = payload['documentId'];
  if (category != 'paper_approval' ||
      documentId is! String ||
      !_idShape.hasMatch(documentId)) {
    return const [];
  }
  final raw = payload['actions'];
  if (raw is! List) return const [];
  final decisions = <NotificationDecision>[];
  for (final entry in raw) {
    final id = entry is Map ? entry['id'] : entry;
    if (id == 'approve') decisions.add(NotificationDecision.approve);
    if (id == 'return') decisions.add(NotificationDecision.returnPaper);
  }
  return decisions;
}

/// Manual WhatsApp send link; automatic sending needs operator credentials
/// on the server and is reported by `/productivity/whatsapp/status`.
Uri? whatsAppLink(String phone, String message) {
  var digits = phone.replaceAll(RegExp(r'[^\d]'), '');
  if (digits.startsWith('00')) digits = digits.substring(2);
  if (digits.length < 8 || digits.length > 15) return null;
  return Uri.https('wa.me', '/$digits', {'text': message});
}

class SetupStepView {
  const SetupStepView({
    required this.key,
    required this.titleEn,
    required this.titleAr,
    required this.done,
    required this.required,
  });

  final String key;
  final String titleEn;
  final String titleAr;
  final bool done;
  final bool required;

  static SetupStepView? fromJson(Object? raw) {
    if (raw is! Map || raw['key'] is! String) return null;
    return SetupStepView(
      key: raw['key'] as String,
      titleEn: raw['titleEn'] is String ? raw['titleEn'] as String : '',
      titleAr: raw['titleAr'] is String ? raw['titleAr'] as String : '',
      done: raw['done'] == true,
      required: raw['required'] == true,
    );
  }
}

/// Report download paths (CSV / XLSX / PDF) shared with the web tools page.
String reportPath(String kind, String format) {
  final base = switch (kind) {
    'departments' => '/reports/departments',
    'people' => '/reports/people',
    'audit' => '/audit-log/export',
    _ => '/reports/departments',
  };
  final safe = const {'csv', 'xlsx', 'pdf'}.contains(format) ? format : 'csv';
  return '$base?format=$safe';
}
