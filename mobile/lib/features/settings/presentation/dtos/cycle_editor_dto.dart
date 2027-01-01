import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_branch_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_stage_config_dto.dart';

export 'package:flow_mobile/features/settings/presentation/dtos/cycle_stage_config_dto.dart';

/// One canvas node being edited on the phone: the same definition the
/// web inspector writes, held as typed fields. Config keys this editor
/// does not know (node comments, anything a newer web wrote) ride
/// through in [preservedConfig]; a known key is only rewritten when
/// the server sent it or the person changed it, so an absent quorum
/// keeps the running stage's value, as on the web.
/// The card kinds a paper stops at, shared by the board, the editor and the paper's own graph.
const cycleStageKinds = <String>{'approval', 'sign', 'review'};

class CycleEditorNodeDto {
  CycleEditorNodeDto({
    required this.id,
    required this.kind,
    required this.label,
    required this.icon,
    required this.posX,
    required this.posY,
    required this.ownerKind,
    required this.ownerUserId,
    required this.ownerName,
    required this.ownerRole,
    required this.stepNo,
    required this.resolver,
    required this.actionKind,
    required this.returnTo,
    required this.requiresSignature,
    required this.approvalQuorum,
    required this.subflowTypeCode,
    required this.paperTypeCode,
    required this.spawns,
    required this.stagePermissions,
    required this.condition,
    required this.comments,
    required this.grantStepId,
    required this.grantRoleCode,
    required this.grantPersonNames,
    required this.preservedConfig,
  });

  factory CycleEditorNodeDto.fromPayload(SettingsPayload node) {
    final config = node.dto('config');
    final condition = node.value('condition');
    return CycleEditorNodeDto(
      id: node.stringOr('id'),
      kind: node.stringOr('kind'),
      label: node.stringOr('label'),
      icon: node.stringOr('icon'),
      posX: node.decimal('posX') ?? 0,
      posY: node.decimal('posY') ?? 0,
      ownerKind: node.stringOr('ownerKind', 'none'),
      ownerUserId: node.string('ownerUserId'),
      ownerName: node.string('ownerName'),
      ownerRole: node.string('ownerRole'),
      stepNo: node.integer('stepNo'),
      resolver: config.string('resolver'),
      actionKind: config.stringOr('actionKind', 'approve'),
      returnTo: config.stringOr('returnTo', 'creator'),
      requiresSignature: config.value('requiresSignature') == true,
      approvalQuorum: (config.integer('approvalQuorum') ?? 1).clamp(1, 20),
      subflowTypeCode: config.stringOr('subflowTypeCode'),
      paperTypeCode: config.stringOr('documentTypeCode'),
      spawns: [
        for (final spawn in config.list('spawns'))
          CycleSpawnDto.fromPayload(spawn),
      ],
      stagePermissions: CycleStagePermissionsDto.fromPayload(
        config.dto('stagePermissions'),
      ),
      condition: condition is Map && condition.isNotEmpty
          ? CycleConditionDto.fromPayload(node.dto('condition')).normalized
          : null,
      comments: [
        for (final comment in config.list('comments'))
          if (comment.stringOr('body').isNotEmpty &&
              comment.stringOr('authorName').isNotEmpty)
            CycleNodeCommentDto.fromPayload(comment),
      ],
      grantStepId: node.dto('stageGrant').string('stepId'),
      grantRoleCode: node.dto('stageGrant').string('roleCode'),
      grantPersonNames: node.dto('stageGrant').strings('personNames'),
      preservedConfig: config,
    );
  }

  /// A node just added, under the drawn board as the web toolbar drops
  /// a new card: no holder yet, named by its kind.
  factory CycleEditorNodeDto.added({
    required String id,
    required String kind,
    required double posY,
  }) => CycleEditorNodeDto(
    id: id,
    kind: kind,
    label: 'canvas.kind.$kind',
    icon: kind,
    posX: 40,
    posY: posY,
    ownerKind: 'none',
    ownerUserId: null,
    ownerName: null,
    ownerRole: null,
    stepNo: null,
    resolver: null,
    actionKind: 'approve',
    returnTo: 'creator',
    requiresSignature: false,
    approvalQuorum: 1,
    subflowTypeCode: '',
    paperTypeCode: '',
    spawns: [],
    stagePermissions: CycleStagePermissionsDto.empty(),
    condition: null,
    comments: [],
    grantStepId: null,
    grantRoleCode: null,
    grantPersonNames: const [],
    preservedConfig: const SettingsPayload.empty(),
  );

  final String id;
  String kind;
  String label;
  String icon;
  double posX;
  double posY;
  String ownerKind;
  String? ownerUserId;
  String? ownerName;
  String? ownerRole;
  int? stepNo;
  String? resolver;
  String actionKind;
  String returnTo;
  bool requiresSignature;
  int approvalQuorum;
  String subflowTypeCode;
  String paperTypeCode; // the paper a start card raises, picked from the types that exist
  List<CycleSpawnDto> spawns;
  CycleStagePermissionsDto stagePermissions;
  CycleConditionDto? condition;
  List<CycleNodeCommentDto> comments;

  /// Who the running stage is granted to, as the server computed it;
  /// read-only here, the grant itself is a rule, not canvas data.
  /// [grantStepId] names the running stage that rule is scoped to,
  /// so the editor can open the rules builder prefilled for it, as
  /// the web inspector's holder link does.
  final String? grantStepId;
  final String? grantRoleCode;
  final List<String> grantPersonNames;
  final SettingsPayload preservedConfig;
  /// Config keys changed here; only these and keys the server sent are written back.
  final Set<String> touchedConfig = {};

  bool get isApproval => cycleStageKinds.contains(kind); // a card a paper stops at
  bool get isSubflow => kind == 'subflow';
  bool get isTrigger => kind == 'trigger';
  bool get isPaper => kind == 'paper'; // names the paper raised here; nothing waits on it
  String? get unusedSide => preservedConfig.string('unusedSide'); // the side a paper card skips
  bool get isStage => isApproval || isSubflow;
  bool get ownerIsPerson => ownerKind == 'account' || ownerUserId != null;
  bool get hasHolder => (ownerRole?.isNotEmpty ?? false) || ownerUserId != null || grantPersonNames.isNotEmpty;

  /// Department/factory managers resolve against the creator; every other role, and a named person,
  /// is fixed, as the web derives it.
  static String resolverFor(String role) => switch (role) {
    'dept_manager' => 'creator_department_manager',
    'factory_manager' => 'creator_factory_manager',
    _ => 'fixed_role',
  };

  void setOwnerRole(String? role) {
    ownerRole = role;
    ownerUserId = null;
    ownerName = null;
    ownerKind = role == null ? 'none' : 'role';
    if (role != null && isApproval) resolver = resolverFor(role);
    touchedConfig.addAll({'resolver', 'roleCode'});
  }

  void setOwnerPerson(String? userId, String? name) {
    ownerKind = 'account';
    ownerUserId = userId;
    ownerName = name;
    ownerRole = null;
    resolver = 'fixed_role';
    // One named person is one seat: the server refuses a quorum here.
    approvalQuorum = 1;
    touchedConfig.addAll({'resolver', 'roleCode', 'approvalQuorum'});
  }

  void touch(String configKey) => touchedConfig.add(configKey);
}
