import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_settings_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_tax_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/role_draft_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/roles_admin_dto.dart';

const roleRow = {
  'id': 'r1',
  'code': 'auditor',
  'nameEn': 'Auditor',
  'nameAr': 'مراجع',
  'isSystem': false,
  'active': true,
  'allSites': true,
  'siteWideView': false,
  'topApprover': false,
  'adminGrantOnly': false,
  'signupOffered': false,
  'claimScope': 'factory',
  'capabilities': ['archive.view'],
  'holderCount': 3,
};

const etaProfileRow = {
  'configured': true,
  'siteId': 's1',
  'rin': '123456789',
  'name': 'North Factory',
  'activityCode': '1234',
  'branchId': '0',
  'serialPrefix': 'NF',
  'address': {
    'country': 'EG',
    'governate': 'Cairo',
    'regionCity': 'Nasr City',
    'street': 'Main',
    'buildingNumber': '7',
    'postalCode': '11765',
    'floor': '2',
    'room': '5',
    'landmark': null,
    'additionalInformation': null,
  },
  'environment': 'production',
  'clientId': 'erp-client',
  'hasClientSecret': true,
  'verificationUrlTemplate': 'https://eta.test/{uuid}',
};

class CatalogFakeRepo implements AdminRepository {
  bool pendingRoleSave = false;
  RoleDraftDto? savedRole;
  EtaProfileDraftDto? savedProfile;
  EtaTaxDraftDto? savedTax;
  EtaTaxCodeDto? deletedTax;
  final calls = <String>[];

  @override
  Future<List<RoleRecordDto>> roles() async => [
    RoleRecordDto.fromPayload(const SettingsPayload(PayloadDto(roleRow))),
  ];

  @override
  Future<PendingOutcome?> createRole(RoleDraftDto draft) async {
    savedRole = draft;
    calls.add('createRole');
    return pendingRoleSave
        ? const PendingOutcome(requestId: 'req-9', diff: [])
        : null;
  }

  @override
  Future<PendingOutcome?> updateRole(RoleDraftDto draft) async {
    savedRole = draft;
    calls.add('updateRole');
    return pendingRoleSave
        ? const PendingOutcome(requestId: 'req-9', diff: [])
        : null;
  }

  @override
  Future<List<SiteDto>> sites() async => const [
    SiteDto(
      id: 's1',
      name: 'North',
      code: 'BNF',
      nameEn: 'North',
      nameAr: 'الشمال',
    ),
    SiteDto(
      id: 's2',
      name: 'South',
      code: 'RNF',
      nameEn: 'South',
      nameAr: 'الجنوب',
    ),
  ];

  @override
  Future<EtaProfileDto> etaProfile(String siteId) async {
    calls.add('profile:$siteId');
    return EtaProfileDto.fromPayload(
      SettingsPayload(PayloadDto({...etaProfileRow, 'siteId': siteId})),
    );
  }

  @override
  Future<void> saveEtaProfile(String siteId, EtaProfileDraftDto draft) async {
    savedProfile = draft;
    calls.add('saveProfile:$siteId');
  }

  @override
  Future<List<EtaTaxCodeDto>> etaTaxCodes(String siteId) async => [
    EtaTaxCodeDto.fromPayload(
      const SettingsPayload(
        PayloadDto({
          'code': 'T1',
          'subtype': 'V009',
          'nameEn': 'VAT',
          'nameAr': 'قيمة مضافة',
          'rate': '14.00000',
          'active': true,
        }),
      ),
    ),
  ];

  @override
  Future<void> saveEtaTaxCode(String siteId, EtaTaxDraftDto draft) async {
    savedTax = draft;
    calls.add('saveTax:$siteId');
  }

  @override
  Future<void> deleteEtaTaxCode(String siteId, EtaTaxCodeDto row) async {
    deletedTax = row;
    calls.add('deleteTax:$siteId');
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class CatalogFakeProfile implements ProfileRepository {
  @override
  Future<MeAccount> me() async => const MeAccount(
    id: 'me1',
    fullName: 'Admin',
    jobTitle: '',
    phone: '',
    publicId: 'P-1',
    email: 'a@example.com',
    hasAvatar: false,
    avatarOnFile: false,
    roles: ['administrator'],
    typeCodes: [],
    sites: [],
    effective: {'manageUserRoles': true, 'etaSettings': true},
    catalogRoles: ['auditor'],
    catalogRoleDetails: [],
    catalogCapabilities: [
      MeCatalogCapability(
        key: 'archive.view',
        area: 'archive',
        everyone: false,
        roles: [],
        enforced: true,
      ),
      MeCatalogCapability(
        key: 'reports.export',
        area: 'reports',
        everyone: false,
        roles: [],
        enforced: false,
      ),
    ],
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
