import 'package:flow_mobile/core/domain/payload_dto.dart';

/// A workflow's own settings as the create/edit form holds them: the same
/// fields the web form sends, trimmed the way the server trims them. An
/// empty [siteId] is the web's "all factories" and is sent as null.
final class AutomationWorkflowDraft {
  const AutomationWorkflowDraft({
    required this.nameEn,
    required this.nameAr,
    required this.siteId,
    required this.ownerUserId,
    required this.actingUserId,
  });

  final String nameEn;
  final String nameAr;
  final String siteId;
  final String ownerUserId;
  final String actingUserId;

  /// The web's create gate, plus the server's 120-character name limit.
  bool get valid =>
      nameEn.trim().isNotEmpty &&
      nameEn.trim().length <= 120 &&
      nameAr.trim().isNotEmpty &&
      nameAr.trim().length <= 120 &&
      ownerUserId.isNotEmpty &&
      actingUserId.isNotEmpty;

  Map<String, Object?> toPayload() => {
    'nameEn': nameEn.trim(),
    'nameAr': nameAr.trim(),
    'siteId': siteId.isEmpty ? null : siteId,
    'ownerUserId': ownerUserId,
    'actingUserId': actingUserId,
  };
}

/// One account the form can name as owner or acting account.
final class AutomationPerson {
  const AutomationPerson({required this.id, required this.fullName});

  factory AutomationPerson.fromPayload(PayloadDto payload) => AutomationPerson(
    id: payload.stringOr('id'),
    fullName: payload.stringOr('fullName'),
  );

  final String id;
  final String fullName;
}

/// One factory the form can scope a workflow to.
final class AutomationSite {
  const AutomationSite({
    required this.id,
    required this.nameEn,
    required this.nameAr,
  });

  factory AutomationSite.fromPayload(PayloadDto payload) => AutomationSite(
    id: payload.stringOr('id'),
    nameEn: payload.stringOr('nameEn'),
    nameAr: payload.stringOr('nameAr'),
  );

  final String id;
  final String nameEn;
  final String nameAr;
}

/// Everything the create/edit form picks from, loaded together.
final class AutomationFormOptions {
  const AutomationFormOptions({required this.people, required this.sites});

  final List<AutomationPerson> people;
  final List<AutomationSite> sites;
}
