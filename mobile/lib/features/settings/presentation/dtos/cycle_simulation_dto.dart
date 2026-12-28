import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// The test route (#4/#16) on the phone: a dry walk over the unsaved
/// board with sample values, mirroring the web simulation and the
/// server's condition reading — a value that cannot be read is false,
/// never a pass. Nothing is saved, sent or approved by trying it.

/// One sample value the walk reads, named by the field a condition
/// asks for (or `subflow:<type>` for a linked paper's outcome).
class CycleSimInputDto {
  const CycleSimInputDto({required this.field, this.value = ''});

  final String field;
  final String value;

  bool get isSubflow => field.startsWith('subflow');
  String get subflowCode =>
      field.startsWith('subflow:') ? field.substring(8) : '';
}

/// One card the walk visited, and the side it sent the paper down.
class CycleSimStepDto {
  const CycleSimStepDto({required this.nodeId, required this.side});

  final String nodeId;
  final String? side;
}

/// Where the walk went and why it stopped, in catalogue keys.
class CycleSimResultDto {
  const CycleSimResultDto({
    required this.steps,
    required this.stopKey,
    this.missingSide,
  });

  final List<CycleSimStepDto> steps;

  /// `canvas.testRunStop.*` key naming the stop.
  final String stopKey;
  final String? missingSide;
}

/// Every field the board's conditions read, in card order — the
/// sample inputs the panel offers.
List<CycleSimInputDto> cycleSimFields(CycleBoardDto board) {
  final fields = <String>[];
  for (final node in board.nodes) {
    if (node.isSubflow) {
      final field = node.subflowTypeCode.isEmpty
          ? 'subflow'
          : 'subflow:${node.subflowTypeCode}';
      if (!fields.contains(field)) fields.add(field);
    }
  }
  for (final node in board.nodes) {
    final field = node.condition?.field ?? '';
    if (field.isNotEmpty && !fields.contains(field)) fields.add(field);
  }
  return [for (final field in fields) CycleSimInputDto(field: field)];
}

bool _compare(String left, String op, String right) {
  final a = num.tryParse(left.replaceAll(',', '').trim());
  final b = num.tryParse(right.replaceAll(',', '').trim());
  return switch (op) {
    'empty' => left.trim().isEmpty,
    'notEmpty' => left.trim().isNotEmpty,
    'contains' => left.toLowerCase().contains(right.toLowerCase()),
    'in' =>
      right
          .split(',')
          .map((part) => part.trim().toLowerCase())
          .contains(left.trim().toLowerCase()),
    'eq' => left.toLowerCase() == right.toLowerCase(),
    'neq' => left.toLowerCase() != right.toLowerCase(),
    'gt' => a != null && b != null && a > b,
    'gte' => a != null && b != null && a >= b,
    'lt' => a != null && b != null && a < b,
    'lte' => a != null && b != null && a <= b,
    _ => false,
  };
}

/// Walks the board the way the engine would: from the trigger (or a
/// card nothing points at), down the side each condition chooses.
CycleSimResultDto simulateCycle(
  CycleBoardDto board,
  List<CycleSimInputDto> inputs,
) {
  if (board.nodes.isEmpty) {
    return const CycleSimResultDto(
      steps: [],
      stopKey: 'canvas.testRunStop.empty',
    );
  }
  String inputOf(String field) =>
      inputs.where((input) => input.field == field).firstOrNull?.value ?? '';
  final pointedAt = {for (final edge in board.edges) edge.to};
  var current =
      board.nodes.where((node) => node.isTrigger).firstOrNull ??
      board.nodes.where((node) => !pointedAt.contains(node.id)).firstOrNull ??
      board.nodes.first;
  final steps = <CycleSimStepDto>[];
  for (var guard = 0; guard < 100; guard++) {
    final outgoing = board.edges.where((edge) => edge.from == current.id);
    String? side;
    if (current.isSubflow) {
      final field = current.subflowTypeCode.isEmpty
          ? 'subflow'
          : 'subflow:${current.subflowTypeCode}';
      side = inputOf(field).trim().toLowerCase() == 'false' ? 'false' : 'true';
    } else if (current.condition != null &&
        outgoing.any(
          (edge) => edge.branch == 'true' || edge.branch == 'false',
        )) {
      final condition = current.condition!;
      side = _compare(inputOf(condition.field), condition.op, condition.value)
          ? 'true'
          : 'false';
    }
    steps.add(CycleSimStepDto(nodeId: current.id, side: side));
    if (outgoing.isEmpty) {
      return CycleSimResultDto(
        steps: steps,
        stopKey: current.kind == 'end'
            ? 'canvas.testRunStop.end'
            : 'canvas.testRunStop.noEdge',
      );
    }
    final taken = side != null
        ? outgoing.where((edge) => edge.branch == side).firstOrNull
        : (outgoing.where((edge) => edge.branch == null).firstOrNull ??
              outgoing.first);
    if (taken == null) {
      return CycleSimResultDto(
        steps: steps,
        stopKey: 'canvas.testRunStop.missingSide',
        missingSide: side,
      );
    }
    final next = board.nodeById(taken.to);
    if (next == null) {
      return CycleSimResultDto(
        steps: steps,
        stopKey: 'canvas.testRunStop.noEdge',
      );
    }
    current = next;
  }
  return CycleSimResultDto(
    steps: steps,
    stopKey: 'canvas.testRunStop.loopLimit',
  );
}
