import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/entities/staff_directory.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_dtos.dart';

/// The board the editor tests start from: a trigger, a branching
/// approval stage with spawns, a matrix and comments, and a subflow.
SettingsPayload canvas() => SettingsPayload(
  PayloadDto.fromDynamic({
    'id': 'cycle-1',
    'docTypeCode': 'CDV',
    'nodes': [
      {
        'id': 't1',
        'kind': 'trigger',
        'label': 'canvas.triggerLabel',
        'icon': 'send',
        'posX': 40,
        'posY': 40,
        'ownerKind': 'none',
        'config': {'futureKey': 'kept'},
      },
      {
        'id': 'n1',
        'kind': 'approval',
        'label': 'dept_manager',
        'icon': 'check',
        'posX': 340,
        'posY': 40,
        'ownerKind': 'role',
        'ownerRole': 'dept_manager',
        'stepNo': 1,
        'config': {
          'roleCode': 'dept_manager',
          'comments': [
            {'id': 'c1', 'authorName': 'Magdy', 'body': 'Bank letter'},
          ],
          'spawns': [
            {'typeCode': 'PR', 'required': true},
            {'typeCode': '', 'required': true},
          ],
          'stagePermissions': {
            'viewRoleCodes': ['auditor'],
            'editRoleCodes': <String>[],
            'viewUserIds': ['u2'],
            'editUserIds': <String>[],
          },
        },
        'condition': {'field': 'amount', 'op': '>', 'value': '1000'},
      },
      {
        'id': 's1',
        'kind': 'subflow',
        'label': 'Cash voucher',
        'icon': 'subflow',
        'posX': 660,
        'posY': 40,
        'ownerKind': 'role',
        'ownerRole': 'cfo',
        'stepNo': 2,
        'config': {'subflowTypeCode': 'INV'},
      },
    ],
    'edges': [
      {'from': 't1', 'to': 'n1', 'branch': null},
      {'from': 'n1', 'to': 's1', 'branch': 'true'},
      {'from': 'n1', 'to': 't1', 'branch': 'false'},
    ],
  }),
);

class FakeCycleAdmin implements AdminRepository {
  String? savedId;
  CycleCanvasSaveDto? saved;
  List<String>? autobuildRoles;
  String? copiedId;

  @override
  Future<List<CycleCanvasDto>> cycles() async => [
    CycleCanvasDto.fromPayload(canvas()),
  ];

  @override
  Future<List<DocTypeDefinitionDto>> documentTypes() async => const [];

  @override
  Future<CycleBoardDto> saveCycle(
    String id,
    CycleCanvasSaveDto definition,
  ) async {
    savedId = id;
    saved = definition;
    return CycleBoardDto(
      id: 'cycle-2',
      docTypeCode: 'CDV',
      nodes: definition.nodes,
      edges: definition.edges,
    );
  }

  @override
  Future<CycleBoardDto> autobuildCycle({
    required List<String> roles,
    num? threshold,
    String? thresholdRole,
  }) async {
    autobuildRoles = roles;
    return CycleBoardDto.fromCanvas(
      SettingsPayload(
        PayloadDto.fromDynamic({
          'nodes': [
            {
              'id': 'g1',
              'kind': 'approval',
              'label': roles.first,
              'icon': 'check',
              'posX': 40,
              'posY': 40,
              'ownerKind': 'role',
              'ownerRole': roles.first,
              'stepNo': 1,
              'config': <String, Object?>{},
            },
          ],
          'edges': <Object?>[],
        }),
      ),
    );
  }

  @override
  Future<void> copyCycle(String id) async => copiedId = id;

  @override
  Future<List<CycleHealthDto>> cycleHealth() async => const [];

  @override
  Future<List<CycleVersionDto>> cycleVersions(String cycleId) async => const [];

  @override
  Future<void> publishCycle(String cycleId) async {}

  @override
  Future<void> rollbackCycle(String cycleId, int version) async {}

  @override
  Future<List<CycleOwnerWorkloadDto>> ownerWorkload() async => const [
    CycleOwnerWorkloadDto(userId: 'u9', name: 'Nadia', count: 3),
  ];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class FakeCycleProfile implements ProfileRepository {
  @override
  Future<MeAccount> me() async => const MeAccount(
    id: 'u1',
    fullName: 'Magdy',
    jobTitle: '',
    phone: '',
    publicId: '',
    email: '',
    hasAvatar: false,
    avatarOnFile: false,
    roles: ['cfo'],
    typeCodes: [],
    sites: [],
    effective: {},
    catalogRoles: ['dept_manager', 'finance_manager', 'cfo', 'auditor'],
    catalogRoleDetails: [],
    catalogCapabilities: [],
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class FakeCycleCollaboration implements CollaborationRepository {
  @override
  Future<List<DirectoryPerson>> directory() async => const [
    DirectoryPerson(id: 'u9', fullName: 'Nadia'),
  ];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
