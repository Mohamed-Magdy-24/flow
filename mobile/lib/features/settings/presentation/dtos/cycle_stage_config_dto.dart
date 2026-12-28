import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// One paper a stage raises when it is approved, as the web inspector
/// edits it: the type, and whether the parent may close without it.
class CycleSpawnDto {
  CycleSpawnDto({required this.typeCode, required this.required});

  factory CycleSpawnDto.fromPayload(SettingsPayload payload) => CycleSpawnDto(
    typeCode: payload.stringOr('typeCode'),
    // The web reads a spawn with no flag as required; the engine only
    // honours an explicit true, so an edited row writes the flag out.
    required: payload.value('required') != false,
  );

  String typeCode;
  bool required;

  Object toJson() => {'typeCode': typeCode, 'required': required};
}

/// The stage permission matrix: beyond the holder, the roles and people
/// who may view this stage's papers, and who may edit their content
/// while they stand here. Editing never approves.
class CycleStagePermissionsDto {
  CycleStagePermissionsDto({
    required this.viewRoleCodes,
    required this.editRoleCodes,
    required this.viewUserIds,
    required this.editUserIds,
  });

  factory CycleStagePermissionsDto.fromPayload(SettingsPayload payload) =>
      CycleStagePermissionsDto(
        viewRoleCodes: payload.strings('viewRoleCodes'),
        editRoleCodes: payload.strings('editRoleCodes'),
        viewUserIds: payload.strings('viewUserIds'),
        editUserIds: payload.strings('editUserIds'),
      );

  factory CycleStagePermissionsDto.empty() => CycleStagePermissionsDto(
    viewRoleCodes: [],
    editRoleCodes: [],
    viewUserIds: [],
    editUserIds: [],
  );

  List<String> viewRoleCodes;
  List<String> editRoleCodes;
  List<String> viewUserIds;
  List<String> editUserIds;

  bool get isEmpty =>
      viewRoleCodes.isEmpty &&
      editRoleCodes.isEmpty &&
      viewUserIds.isEmpty &&
      editUserIds.isEmpty;

  Object toJson() => {
    'viewRoleCodes': viewRoleCodes,
    'editRoleCodes': editRoleCodes,
    'viewUserIds': viewUserIds,
    'editUserIds': editUserIds,
  };
}

/// One note a manager left on a card (#8). It lives in the node's
/// config, so it travels through save, draft/publish, rollback and
/// cycle copy exactly as on the web.
class CycleNodeCommentDto {
  const CycleNodeCommentDto({
    required this.id,
    required this.authorId,
    required this.authorName,
    required this.body,
    required this.at,
  });

  factory CycleNodeCommentDto.fromPayload(SettingsPayload payload) =>
      CycleNodeCommentDto(
        id: payload.stringOr('id'),
        authorId: payload.stringOr('authorId'),
        authorName: payload.stringOr('authorName'),
        body: payload.stringOr('body'),
        at: payload.stringOr('at'),
      );

  final String id;
  final String authorId;
  final String authorName;
  final String body;
  final String at;

  Object toJson() => {
    'id': id,
    'authorId': authorId,
    'authorName': authorName,
    'body': body,
    'at': at,
  };
}
