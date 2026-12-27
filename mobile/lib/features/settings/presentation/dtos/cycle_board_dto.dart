import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_stage_dto.dart';

/// The cycle that runs one document type, as the phone reads it: the stages
/// in order and where each branch leads. The web draws this board with a
/// mouse; here it is read, not dragged.
class CycleBoardDto {
  const CycleBoardDto({required this.id, required this.stages});

  /// The cycle the type points at, or the one built on its code; null when
  /// no cycle runs this type yet.
  static CycleBoardDto? fromCycles(
    List<PayloadDto> cycles, {
    required String typeCode,
  }) {
    final mine = cycles.where((cycle) {
      final docTypeCode = cycle.stringOr('docTypeCode');
      final cycleCode = cycle.stringOr('code');
      return docTypeCode == typeCode ||
          cycleCode == typeCode ||
          cycleCode.startsWith('${typeCode}_');
    }).toList();
    if (mine.isEmpty) return null;
    return CycleBoardDto.fromCanvas(mine.first);
  }

  factory CycleBoardDto.fromCanvas(PayloadDto canvas) {
    final nodes = canvas.list('nodes');
    final edges = canvas.list('edges');
    final byId = {for (final node in nodes) node.stringOr('id'): node};
    final stages =
        nodes
            .where(
              (node) => CycleStageKind.fromWire(node.string('kind')) != null,
            )
            .toList()
          ..sort(
            (a, b) =>
                (a.integer('stepNo') ?? 0).compareTo(b.integer('stepNo') ?? 0),
          );
    return CycleBoardDto(
      id: canvas.stringOr('id'),
      stages: [
        for (final stage in stages)
          CycleStageDto.fromNode(stage, edges: edges, byId: byId),
      ],
    );
  }

  final String id;
  final List<CycleStageDto> stages;

  bool get hasVersions => id.isNotEmpty;
}

/// One saved version of a cycle, and whether it can be rolled back to.
class CycleVersionDto {
  const CycleVersionDto({required this.version, required this.state});

  factory CycleVersionDto.fromPayload(PayloadDto payload) => CycleVersionDto(
    version: payload.integer('version') ?? 0,
    state: payload.string('state'),
  );

  static List<CycleVersionDto> listFromPayload(PayloadDto payload) => [
    for (final item in payload.list('items')) CycleVersionDto.fromPayload(item),
  ];

  final int version;
  final String? state;

  bool get isPublished => state == 'published';

  String get label => 'v$version $state';
}
