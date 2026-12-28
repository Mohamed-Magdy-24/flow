import 'package:flow_mobile/core/domain/payload_dto.dart';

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
  final dto = PayloadDto.fromDynamic(payload);
  final documentId = dto.value('documentId');
  if (dto.value('category') != 'paper_approval' ||
      documentId is! String ||
      !_idShape.hasMatch(documentId)) {
    return const [];
  }
  final decisions = <NotificationDecision>[];
  for (final entry in dto.rawList('actions')) {
    final id = entry is Map ? PayloadDto.fromDynamic(entry).value('id') : entry;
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
    this.path = '',
    this.count = 0,
  });

  final String key;
  final String titleEn;
  final String titleAr;
  final bool done;
  final bool required;

  /// Where the web finishes this step; kept for parity checks. The
  /// phone opens [target] instead, the exact screen for the step.
  final String path;
  final int count;

  /// The Guide-target screen that finishes this step on the phone, or
  /// null when no screen can be built without the desk's own arguments
  /// (the first paper needs the shell-loaded types and locations).
  String? get target => switch (key) {
    'site' || 'department' => 'locations',
    'users' => 'users',
    'paper_type' => 'types',
    'workflow' => 'cycles',
    'integration' => 'integrations',
    _ => null,
  };

  factory SetupStepView.fromJson(Object? raw) {
    final dto = PayloadDto.fromDynamic(raw);
    final key = dto.value('key');
    if (raw is! Map || key is! String) {
      throw const FormatException('setup step without a key');
    }
    return SetupStepView(
      key: key,
      titleEn: dto.value('titleEn') is String
          ? dto.value('titleEn') as String
          : '',
      titleAr: dto.value('titleAr') is String
          ? dto.value('titleAr') as String
          : '',
      done: dto.value('done') == true,
      required: dto.value('required') == true,
      path: dto.value('path') is String ? dto.value('path') as String : '',
      count: dto.integer('count') ?? 0,
    );
  }

  static SetupStepView? tryFromJson(Object? raw) {
    try {
      return SetupStepView.fromJson(raw);
    } on FormatException {
      return null;
    }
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
