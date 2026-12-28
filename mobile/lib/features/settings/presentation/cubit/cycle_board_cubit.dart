import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_editor.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_loader.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_branch_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_canvas_extras_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';

export 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';

/// The cycle that runs one document type. Edits land on the draft at
/// once; Save writes the whole definition through
/// `PUT /admin/cycles/:id`, Discard reads the saved board again. The
/// web canvas extras ride here: undo/redo (#5), tidy (#6),
/// templates/autobuild unsaved (#1/#2), node comments (#8) and the
/// test-route walk (#4).
class CycleBoardCubit extends ResourceCubit<CycleBoardData> {
  CycleBoardCubit(
    this._admin,
    ProfileRepository profile,
    CollaborationRepository collaboration,
    this._notice, {
    required String typeCode,
  }) : _typeCode = typeCode,
       super(
         () => loadCycleBoardData(_admin, profile, collaboration, typeCode),
       );

  final AdminRepository _admin;
  final NoticeCubit _notice;
  final String _typeCode;
  CycleBoardServerActions get _server =>
      CycleBoardServerActions(_admin, _notice, _typeCode);
  final CycleBoardEditor _editor = CycleBoardEditor();

  CycleBoardData? get _data => state is ResourceLoaded<CycleBoardData>
      ? (state as ResourceLoaded<CycleBoardData>).data
      : null;

  void _emit(CycleBoardData data) {
    if (isClosed) return;
    emit(
      ResourceLoaded(
        data.copyWith(canUndo: _editor.canUndo, canRedo: _editor.canRedo),
      ),
    );
  }

  void _record({String key = ''}) {
    final data = _data;
    if (data != null) _editor.record(data, key: key);
  }

  @override
  Future<void> reload() {
    _editor.clearHistory();
    return super.reload();
  }

  void _apply(bool Function(CycleBoardData) edit) {
    final data = _data;
    if (data != null && edit(data)) {
      _emit(data.copyWith(dirty: true, clearSimResult: true));
    }
  }

  void editNode(String nodeId, void Function(CycleEditorNodeDto) edit) =>
      _apply((data) => _editor.editNode(data, _record, nodeId, edit));

  void setBranchTarget(String nodeId, CycleBranchSide side, String? to) =>
      _apply(
        (data) => _editor.setBranchTarget(data, _record, nodeId, side, to),
      );

  void setPlainTarget(String nodeId, String? to) =>
      _apply((data) => _editor.setPlainTarget(data, _record, nodeId, to));

  /// Adds a card and returns its id so the editor opens on it.
  String? addNode(String kind) {
    final data = _data;
    if (data == null) return null;
    final id = _editor.addNode(data, _record, kind);
    if (id != null) _emit(data.copyWith(dirty: true, clearSimResult: true));
    return id;
  }

  void deleteNode(String nodeId) =>
      _apply((data) => _editor.deleteNode(data, _record, nodeId));

  void undo() => _restore(_editor.undo);
  void redo() => _restore(_editor.redo);

  void _restore(CycleBoardDto? Function(CycleBoardData) step) {
    final data = _data;
    final restored = data == null ? null : step(data);
    if (data == null || restored == null) return;
    _emit(data.landed(restored, dirty: true));
  }

  void tidy() {
    final data = _data;
    if (data != null && _editor.tidy(data)) {
      _emit(data.copyWith(dirty: true));
    }
  }

  /// A template (#1) or manual autobuild (#2): the generated board
  /// lands unsaved for review, as on the web; undo brings the old
  /// board back, Save writes the new one.
  Future<bool> applyAutobuild({
    required List<String> roles,
    num? threshold,
    String? thresholdRole,
  }) async {
    final data = _data;
    final board = data?.board;
    if (data == null || board == null) return false;
    final landed = await _server.autobuild(
      board,
      roles: roles,
      threshold: threshold,
      thresholdRole: thresholdRole,
    );
    if (landed == null) return false;
    _record();
    _emit(data.landed(landed, dirty: true));
    return true;
  }

  /// Copy this cycle server-side (#7).
  Future<bool> copyCycle() async {
    final board = _data?.board;
    if (board == null || board.id.isEmpty) return false;
    return _server.copy(board);
  }

  /// Leaves a note on one card (#8); it saves with the board.
  void addNodeComment(String nodeId, String body) {
    final data = _data;
    if (data == null || data.options.meName.isEmpty || body.trim().isEmpty) {
      return;
    }
    editNode(
      nodeId,
      (node) => appendNodeComment(
        node,
        authorId: data.options.meId,
        authorName: data.options.meName,
        body: body,
      ),
    );
  }

  void setSimInput(String field, String value) {
    final data = _data;
    if (data != null) _emit(data.withSimInput(field, value));
  }

  void runSimulation() {
    final data = _data;
    final board = data?.board;
    if (data != null && board != null) {
      _emit(data.copyWith(simResult: simulateCycle(board, data.simInputs)));
    }
  }

  void clearSimulation() {
    final data = _data;
    if (data != null) _emit(data.copyWith(clearSimResult: true));
  }

  /// Writes the whole definition; papers in flight keep their
  /// version, and the answer carries the saved board's cycle id.
  Future<bool> save() async {
    final data = _data;
    final board = data?.board;
    if (data == null || board == null || data.saving) return false;
    if (board.saveDto.issues.isNotEmpty) {
      _notice.show('errors.validationFailed');
      return false;
    }
    _emit(data.copyWith(saving: true));
    final landed = await _server.save(board);
    final current = _data ?? data;
    if (landed == null) {
      _emit(current.copyWith(saving: false));
      return false;
    }
    _editor.clearHistory();
    _emit(current.landed(landed, dirty: false));
    return true;
  }

  Future<void> discard() => reload();
}
