import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/domain/capability.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';

/// The board plus everything its editor offers. The board itself must
/// load; roles, people, types, workload and the comment author are
/// best-effort — a refusal there narrows the editor, it does not hide
/// the cycle.
Future<CycleBoardData> loadCycleBoardData(
  AdminRepository admin,
  ProfileRepository profile,
  CollaborationRepository collaboration,
  String typeCode,
) async {
  final board = CycleBoardDto.fromCycles(
    await admin.cycles(),
    typeCode: typeCode,
  );
  var roles = AppConfig.fallbackRoles;
  var meId = '';
  var meName = '';
  var canWriteRules = false;
  try {
    final me = await profile.me();
    if (me.catalogRoles.isNotEmpty) roles = me.catalogRoles;
    meId = me.id ?? '';
    meName = me.fullName;
    canWriteRules = me.grantedAny([Capability.rulesManage]);
  } catch (error, stack) {
    FlowErrorLog.swallowed('cycleBoard.roles', error, stack);
  }
  var people = CycleEditorOptionsDto.empty.people;
  try {
    people = await collaboration.directory();
  } catch (error, stack) {
    FlowErrorLog.swallowed('cycleBoard.people', error, stack);
  }
  var types = CycleEditorOptionsDto.empty.types;
  try {
    types = [
      for (final type in await admin.documentTypes())
        CycleTypeOptionDto.fromDefinition(type),
    ];
  } catch (error, stack) {
    FlowErrorLog.swallowed('cycleBoard.types', error, stack);
  }
  var workload = CycleEditorOptionsDto.empty.workload;
  try {
    workload = await admin.ownerWorkload();
  } catch (error, stack) {
    // No tracking grant, no workload line; the board still reads.
    FlowErrorLog.swallowed('cycleBoard.workload', error, stack);
  }
  return CycleBoardData(
    board: board,
    options: CycleEditorOptionsDto(
      roles: roles,
      people: people,
      types: types,
      workload: workload,
      meId: meId,
      meName: meName,
      canWriteRules: canWriteRules,
    ),
    simInputs: board == null ? const [] : cycleSimFields(board),
  );
}

/// The board's server writes, kept out of the cubit so it stays the
/// state holder: autobuild/template landing, copy and save. Each
/// returns the board to show, or null after reporting the refusal.
class CycleBoardServerActions {
  const CycleBoardServerActions(this._admin, this._notice, this._typeCode);

  final AdminRepository _admin;
  final NoticeCubit _notice;
  final String _typeCode;

  /// The generated board on the current cycle's id, unsaved (#1/#2).
  Future<CycleBoardDto?> autobuild(
    CycleBoardDto board, {
    required List<String> roles,
    num? threshold,
    String? thresholdRole,
  }) async {
    try {
      final generated = await _admin.autobuildCycle(
        roles: roles,
        threshold: threshold,
        thresholdRole: thresholdRole,
      );
      return CycleBoardDto(
        id: board.id,
        docTypeCode: board.docTypeCode,
        nodes: generated.nodes,
        edges: generated.edges,
      );
    } catch (error) {
      _notice.fail(error);
      return null;
    }
  }

  Future<bool> copy(CycleBoardDto board) async {
    try {
      await _admin.copyCycle(board.id);
      return true;
    } catch (error) {
      _notice.fail(error);
      return false;
    }
  }

  /// The saved board under its (possibly new) cycle id.
  Future<CycleBoardDto?> save(CycleBoardDto board) async {
    try {
      final saved = await _admin.saveCycle(board.id, board.saveDto);
      _notice.show('canvas.saved');
      return CycleBoardDto(
        id: saved.id,
        docTypeCode: saved.docTypeCode.isEmpty ? _typeCode : saved.docTypeCode,
        nodes: saved.nodes,
        edges: saved.edges,
      );
    } catch (error) {
      _notice.fail(error);
      return null;
    }
  }
}
