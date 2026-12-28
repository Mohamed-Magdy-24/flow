import 'package:flow_mobile/features/settings/domain/entities/staff_directory.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_simulation_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_definition_dto.dart';

export 'package:flow_mobile/features/settings/presentation/dtos/cycle_simulation_dto.dart';

/// A document type a spawn or subflow can name, in both languages.
class CycleTypeOptionDto {
  const CycleTypeOptionDto({
    required this.code,
    required this.nameEn,
    required this.nameAr,
    required this.enabled,
  });

  factory CycleTypeOptionDto.fromDefinition(DocTypeDefinitionDto type) =>
      CycleTypeOptionDto(
        code: type.code,
        nameEn: type.nameEn,
        nameAr: type.nameAr,
        enabled: type.enabled,
      );

  final String code;
  final String nameEn;
  final String nameAr;
  final bool enabled;

  String nameFor(bool isAr) {
    final name = isAr ? nameAr : nameEn;
    return name.isEmpty ? code : name;
  }
}

/// Papers waiting on one named holder (#9), from the workload
/// endpoint, so a stage card can show its owner's load.
class CycleOwnerWorkloadDto {
  const CycleOwnerWorkloadDto({
    required this.userId,
    required this.name,
    required this.count,
  });

  factory CycleOwnerWorkloadDto.fromPayload(SettingsPayload payload) =>
      CycleOwnerWorkloadDto(
        userId: payload.stringOr('userId'),
        name: payload.stringOr('name'),
        count:
            int.tryParse(payload.stringOr('count')) ??
            payload.integer('count') ??
            0,
      );

  final String userId;
  final String name;
  final int count;
}

/// What the cycle editor can offer: the roles a stage can be held by,
/// the people it can be handed to, and the paper types it can raise
/// or invoke. The same three lists the web inspector reads.
class CycleEditorOptionsDto {
  const CycleEditorOptionsDto({
    required this.roles,
    required this.people,
    required this.types,
    this.workload = const [],
    this.meId = '',
    this.meName = '',
    this.canWriteRules = false,
  });

  static const empty = CycleEditorOptionsDto(roles: [], people: [], types: []);

  final List<String> roles;
  final List<DirectoryPerson> people;
  final List<CycleTypeOptionDto> types;
  final List<CycleOwnerWorkloadDto> workload;

  /// The signed-in manager, who authors a node comment (#8).
  final String meId;
  final String meName;

  /// Whether the manager may write rules, so the stage-grant link
  /// opens the builder prefilled instead of read-only, as the web
  /// rules page gates its stepId prefill on the same grant.
  final bool canWriteRules;

  /// Papers waiting on [ownerName], or null when the workload answer
  /// does not name them (a role-held stage has no single load).
  int? workloadFor({String? ownerUserId, String ownerName = ''}) => workload
      .where(
        (row) =>
            (ownerUserId != null &&
                ownerUserId.isNotEmpty &&
                row.userId == ownerUserId) ||
            (ownerName.isNotEmpty && row.name == ownerName),
      )
      .map((row) => row.count)
      .firstOrNull;

  /// Enabled types a spawn may raise; a current code the list no
  /// longer offers stays selectable so the row still reads as itself.
  List<CycleTypeOptionDto> spawnTypes(String current) => [
    if (current.isNotEmpty && !types.any((type) => type.code == current))
      CycleTypeOptionDto(
        code: current,
        nameEn: current,
        nameAr: current,
        enabled: true,
      ),
    for (final type in types)
      if (type.enabled) type,
  ];

  /// Enabled types a subflow may invoke: never the cycle's own type,
  /// as the web picker excludes it.
  List<CycleTypeOptionDto> subflowTypes(String ownTypeCode, String current) => [
    for (final type in spawnTypes(current))
      if (type.code != ownTypeCode) type,
  ];

  String personName(String userId) =>
      people
          .where((person) => person.id == userId)
          .map((person) => person.fullName)
          .firstOrNull ??
      userId;
}

/// The board as the screen holds it: the editable definition, what the
/// editor can offer, and whether unsaved edits are waiting. A null
/// [board] means no cycle runs this type yet.
class CycleBoardData {
  const CycleBoardData({
    required this.board,
    required this.options,
    this.dirty = false,
    this.saving = false,
    this.revision = 0,
    this.canUndo = false,
    this.canRedo = false,
    this.simInputs = const [],
    this.simResult,
  });

  final CycleBoardDto? board;
  final CycleEditorOptionsDto options;
  final bool dirty;
  final bool saving;
  final int revision;
  final bool canUndo;
  final bool canRedo;
  final List<CycleSimInputDto> simInputs;
  final CycleSimResultDto? simResult;

  CycleBoardData copyWith({
    CycleBoardDto? board,
    bool? dirty,
    bool? saving,
    bool? canUndo,
    bool? canRedo,
    List<CycleSimInputDto>? simInputs,
    CycleSimResultDto? simResult,
    bool clearSimResult = false,
  }) => CycleBoardData(
    board: board ?? this.board,
    options: options,
    dirty: dirty ?? this.dirty,
    saving: saving ?? this.saving,
    revision: revision + 1,
    canUndo: canUndo ?? this.canUndo,
    canRedo: canRedo ?? this.canRedo,
    simInputs: simInputs ?? this.simInputs,
    simResult: clearSimResult ? null : (simResult ?? this.simResult),
  );

  /// A replacement board (undo, template, save) with fresh test-route
  /// fields for its conditions and no stale walk result.
  CycleBoardData landed(CycleBoardDto next, {required bool dirty}) => copyWith(
    board: next,
    dirty: dirty,
    saving: false,
    simInputs: cycleSimFields(next),
    clearSimResult: true,
  );

  CycleBoardData withSimInput(String field, String value) => copyWith(
    simInputs: [
      for (final input in simInputs)
        input.field == field
            ? CycleSimInputDto(field: field, value: value)
            : input,
    ],
  );
}
