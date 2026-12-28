import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_history_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_branch_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';

/// The board's card and wire edits, applied to the draft in place as
/// the web inspector applies them. Each edit first snapshots the
/// board through [record] so undo can take it back; the cubit owns
/// emitting the new state afterwards.
class CycleBoardEditor {
  final CycleBoardHistoryDto _history = CycleBoardHistoryDto();
  int _added = 0;

  bool get canUndo => _history.canUndo;
  bool get canRedo => _history.canRedo;
  void clearHistory() => _history.clear();

  /// Snapshots the board before one edit, for undo (#5).
  void record(CycleBoardData data, {String key = ''}) {
    final board = data.board;
    if (board != null) _history.record(board, key: key);
  }

  CycleBoardDto? undo(CycleBoardData data) =>
      data.board == null ? null : _history.undo(data.board!);

  CycleBoardDto? redo(CycleBoardData data) =>
      data.board == null ? null : _history.redo(data.board!);

  /// Auto-layout (#6): positions only, undoable like any edit.
  bool tidy(CycleBoardData data) {
    final board = data.board;
    if (board == null || board.nodes.isEmpty) return false;
    record(data);
    tidyCycleBoard(board);
    return true;
  }

  /// One edit to one card.
  bool editNode(
    CycleBoardData data,
    void Function({String key}) record,
    String nodeId,
    void Function(CycleEditorNodeDto) edit,
  ) {
    final node = data.board?.nodeById(nodeId);
    if (node == null) return false;
    record(key: nodeId);
    edit(node);
    return true;
  }

  /// Where a branch side leads, as the web wires it: the side's old
  /// wire goes, and a duplicate to the same card with it.
  bool setBranchTarget(
    CycleBoardData data,
    void Function({String key}) record,
    String nodeId,
    CycleBranchSide side,
    String? to,
  ) {
    final board = data.board;
    if (board == null) return false;
    record();
    board.edges.removeWhere(
      (edge) =>
          edge.from == nodeId &&
          (edge.branch == side.wire || (to != null && edge.to == to)),
    );
    if (to != null) {
      board.edges.add(
        CycleEditorEdgeDto(from: nodeId, to: to, branch: side.wire),
      );
    }
    return true;
  }

  /// The plain next-stage wire: this picker moves the first one out
  /// of the card; any further wires the web drew stay.
  bool setPlainTarget(
    CycleBoardData data,
    void Function({String key}) record,
    String nodeId,
    String? to,
  ) {
    final board = data.board;
    if (board == null) return false;
    record();
    final plain = board.edges
        .where((edge) => edge.from == nodeId && edge.branch == null)
        .firstOrNull;
    if (to == null) {
      if (plain != null) board.edges.remove(plain);
    } else if (plain != null) {
      plain.to = to;
    } else {
      board.edges.add(CycleEditorEdgeDto(from: nodeId, to: to, branch: null));
    }
    return true;
  }

  /// Adds a card under the board, as the web toolbar does, and
  /// returns its id so the editor opens on it straight away.
  String? addNode(
    CycleBoardData data,
    void Function({String key}) record,
    String kind,
  ) {
    final board = data.board;
    if (board == null) return null;
    record();
    final lowest = board.nodes.fold<double>(
      0,
      (max, node) => node.posY > max ? node.posY : max,
    );
    final id = 'new-${DateTime.now().millisecondsSinceEpoch}-${++_added}';
    board.nodes.add(
      CycleEditorNodeDto.added(
        id: id,
        kind: kind,
        posY: board.nodes.isEmpty ? 40 : lowest + 130,
      ),
    );
    return id;
  }

  bool deleteNode(
    CycleBoardData data,
    void Function({String key}) record,
    String nodeId,
  ) {
    final board = data.board;
    if (board == null) return false;
    record();
    board.nodes.removeWhere((node) => node.id == nodeId);
    board.edges.removeWhere((edge) => edge.from == nodeId || edge.to == nodeId);
    return true;
  }
}
