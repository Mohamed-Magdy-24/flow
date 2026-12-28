import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request.dart';

/// The access-request wire shape, parsed at the data boundary into the
/// typed [AccessRequest] the rest of the feature reads. Missing text
/// stays empty and missing lists stay empty — nothing is invented, and
/// a note or decider the server did not send stays absent.
AccessRequest accessRequestFromPayload(PayloadDto payload) {
  final requester = payload.dto('requester');
  final hasDepartment = requester.hasValue('departmentId');
  return AccessRequest(
    id: '${payload.value('id')}',
    status: payload.string('status') ?? '',
    reason: '${payload.value('reason') ?? ''}',
    roleCodes: payload.strings('roleCodes'),
    typeCodes: payload.strings('typeCodes'),
    siteIds: payload.strings('siteIds'),
    capabilityKeys: payload.strings('capabilityKeys'),
    requester: AccessRequester(
      fullName: '${requester.value('fullName') ?? ''}',
      publicId: '${requester.value('publicId') ?? ''}',
      jobTitle: '${requester.value('jobTitle') ?? ''}',
      departmentNameAr: hasDepartment
          ? '${requester.value('departmentNameAr')}'
          : null,
      departmentNameEn: hasDepartment
          ? '${requester.value('departmentNameEn')}'
          : null,
      siteCodes: requester.strings('siteCodes'),
      email: '${requester.value('email') ?? ''}',
      roleCodes: requester.strings('roleCodes'),
      typeCodes: requester.strings('typeCodes'),
      siteIds: requester.strings('siteIds'),
    ),
    decisionNote: payload.hasValue('decisionNote')
        ? '${payload.value('decisionNote')}'
        : null,
    decidedByName: payload.hasValue('decidedByName')
        ? '${payload.value('decidedByName')}'
        : null,
  );
}
