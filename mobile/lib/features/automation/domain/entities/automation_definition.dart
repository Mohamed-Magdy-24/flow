import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_condition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_facts.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_payload.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_node_config.dart';

/// One card on a workflow's canvas: where the editor left it, what it is
/// called in both languages, and the typed settings it carries.
final class AutomationCanvasNode {
  const AutomationCanvasNode({
    required this.id,
    required this.kind,
    required this.labelAr,
    required this.labelEn,
    required this.x,
    required this.y,
    required this.config,
  });

  factory AutomationCanvasNode.fromPayload(PayloadDto payload) =>
      AutomationCanvasNode(
        id: payload.stringOr('id'),
        kind: payload.stringOr('kind'),
        labelAr: payload.stringOr('labelAr'),
        labelEn: payload.stringOr('labelEn'),
        x: payload.decimal('x') ?? 0,
        y: payload.decimal('y') ?? 0,
        config: AutomationNodeConfig.fromPayload(payload.dto('config')),
      );

  final String id;
  final String kind;
  final String labelAr;
  final String labelEn;
  final double x;
  final double y;
  final AutomationNodeConfig config;

  AutomationCondition get condition =>
      config.condition ??
      const AutomationCondition.leaf(field: '', cmp: '', value: '');

  List<AutomationConfigFact> get facts => automationConfigFacts(config);

  AutomationCanvasNode copyWith({
    String? labelAr,
    String? labelEn,
    double? x,
    double? y,
    AutomationNodeConfig? config,
  }) => AutomationCanvasNode(
    id: id,
    kind: kind,
    labelAr: labelAr ?? this.labelAr,
    labelEn: labelEn ?? this.labelEn,
    x: x ?? this.x,
    y: y ?? this.y,
    config: config ?? this.config,
  );

  Map<String, Object?> toPayload() => {
    'id': id,
    'kind': kind,
    'labelEn': labelEn,
    'labelAr': labelAr,
    'x': x,
    'y': y,
    'config': automationConfigPayload(kind, config),
  };
}

/// One wire between two cards; [when] is the side it leaves by
/// (`true`/`false` for a condition, `body`/`done` for a loop), if any.
final class AutomationCanvasEdge {
  const AutomationCanvasEdge({
    required this.from,
    required this.to,
    required this.when,
  });

  final String from;
  final String to;
  final String? when;

  Map<String, Object?> toPayload() => {'from': from, 'to': to, 'when': when};
}

/// A workflow version's drawing: its cards and the wires between them.
final class AutomationDefinition {
  const AutomationDefinition({required this.nodes, required this.edges});

  factory AutomationDefinition.fromPayload(PayloadDto payload) =>
      AutomationDefinition(
        nodes: [
          for (final node in payload.list('nodes'))
            AutomationCanvasNode.fromPayload(node),
        ],
        edges: [
          for (final edge in payload.list('edges'))
            AutomationCanvasEdge(
              from: edge.stringOr('from'),
              to: edge.stringOr('to'),
              when: edge.string('when')?.trim().isEmpty ?? true
                  ? null
                  : edge.string('when')!.trim(),
            ),
        ],
      );

  static const empty = AutomationDefinition(nodes: [], edges: []);

  final List<AutomationCanvasNode> nodes;
  final List<AutomationCanvasEdge> edges;

  AutomationCanvasNode? nodeById(String id) =>
      nodes.where((node) => node.id == id).firstOrNull;

  AutomationDefinition copyWith({
    List<AutomationCanvasNode>? nodes,
    List<AutomationCanvasEdge>? edges,
  }) => AutomationDefinition(
    nodes: nodes ?? this.nodes,
    edges: edges ?? this.edges,
  );

  Map<String, Object?> toPayload() => {
    'version': 1,
    'nodes': [for (final node in nodes) node.toPayload()],
    'edges': [for (final edge in edges) edge.toPayload()],
  };
}

/// One workflow opened on its canvas: the drawing the web editor would
/// show (the open draft when there is one, else the published version),
/// with both version numbers so the screen can say which is live.
final class AutomationWorkflowDetail {
  const AutomationWorkflowDetail({
    required this.id,
    required this.nameAr,
    required this.nameEn,
    required this.status,
    required this.publishedVersionNo,
    required this.draftVersionNo,
    required this.definition,
  });

  factory AutomationWorkflowDetail.fromPayload(PayloadDto payload) {
    final current = payload.dto('current');
    final draft = payload.dto('draft');
    final source = draft.isNotEmpty ? draft : current;
    return AutomationWorkflowDetail(
      id: payload.stringOr('id'),
      nameAr: payload.stringOr('nameAr'),
      nameEn: payload.stringOr('nameEn'),
      status: payload.stringOr('status'),
      publishedVersionNo: current.string('versionNo'),
      draftVersionNo: draft.string('versionNo'),
      definition: source.isEmpty
          ? AutomationDefinition.empty
          : AutomationDefinition.fromPayload(source.dto('definition')),
    );
  }

  final String id;
  final String nameAr;
  final String nameEn;
  final String status;
  final String? publishedVersionNo;
  final String? draftVersionNo;
  final AutomationDefinition definition;

  AutomationWorkflowDetail withDefinition(AutomationDefinition next) =>
      AutomationWorkflowDetail(
        id: id,
        nameAr: nameAr,
        nameEn: nameEn,
        status: status,
        publishedVersionNo: publishedVersionNo,
        draftVersionNo: draftVersionNo,
        definition: next,
      );
}
