/// The person who sent an access request, as the approver inbox prints
/// them and the grant prefill reads what they already hold.
final class AccessRequester {
  const AccessRequester({
    required this.fullName,
    required this.publicId,
    required this.jobTitle,
    required this.departmentNameAr,
    required this.departmentNameEn,
    required this.siteCodes,
    required this.email,
    required this.roleCodes,
    required this.typeCodes,
    required this.siteIds,
  });

  final String fullName;
  final String publicId;
  final String jobTitle;

  /// Null when the requester carries no department at all; the inbox
  /// subtitle then leaves the department out instead of printing one.
  final String? departmentNameAr;
  final String? departmentNameEn;
  final List<String> siteCodes;
  final String email;
  final List<String> roleCodes;
  final List<String> typeCodes;
  final List<String> siteIds;
}

/// One access request, parsed once at the repository boundary. The card,
/// the inbox and the edit-and-approve sheet read these fields; the raw
/// payload never reaches a cubit or a widget.
final class AccessRequest {
  const AccessRequest({
    required this.id,
    required this.status,
    required this.reason,
    required this.roleCodes,
    required this.typeCodes,
    required this.siteIds,
    required this.capabilityKeys,
    required this.requester,
    required this.decisionNote,
    required this.decidedByName,
  });

  final String id;

  /// The status word as sent; an unknown one is shown as itself.
  final String status;
  final String reason;
  final List<String> roleCodes;
  final List<String> typeCodes;
  final List<String> siteIds;
  final List<String> capabilityKeys;
  final AccessRequester requester;

  /// Null when the server sent no note; a sent note prints as sent.
  final String? decisionNote;

  /// Null when nobody is recorded as having decided.
  final String? decidedByName;
}
