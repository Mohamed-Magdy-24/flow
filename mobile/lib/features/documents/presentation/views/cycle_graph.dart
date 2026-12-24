import 'dart:math' as math;

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';

/// The cycle canvas itself, live on the phone: the nodes and wires exactly as drawn in
/// the editor — true and false sides included — with this paper's place on them. The node
/// holding the paper pulses, the walked path is lit, the branch not taken is dimmed, and
/// what is ahead is an outline. The document cubit re-reads the paper every few seconds
/// while it walks, so the highlight moves on its own when a stage is decided. Pinch to
/// zoom, drag to pan, expand for the full screen.
///
/// The server sends the graph with states decided (cycleGraph on the detail); the mapping
/// below is the same one the server runs, kept for a payload that predates it, where the
/// graph is synthesised from the ordered stages instead. Keep it in step with
/// backend/src/domain/cycle-graph-state.ts.
enum CycleNodeState { completed, current, upcoming, notTaken, returned }

enum CycleEdgeState { taken, current, upcoming, notTaken }

class CycleGraphNodeData {
  const CycleGraphNodeData({
    required this.id,
    required this.kind,
    required this.label,
    required this.posX,
    required this.posY,
    required this.ownerName,
    required this.ownerRole,
    required this.stepNo,
    required this.hasCondition,
    required this.requiresSignature,
    required this.state,
  });
  final String id;
  final String kind;
  final String label;
  final double posX;
  final double posY;
  final String? ownerName;
  final String? ownerRole;
  final int? stepNo;
  final bool hasCondition;
  final bool requiresSignature;
  final CycleNodeState state;

  CycleGraphNodeData withState(CycleNodeState next) => CycleGraphNodeData(
        id: id,
        kind: kind,
        label: label,
        posX: posX,
        posY: posY,
        ownerName: ownerName,
        ownerRole: ownerRole,
        stepNo: stepNo,
        hasCondition: hasCondition,
        requiresSignature: requiresSignature,
        state: next,
      );
}

class CycleGraphEdgeData {
  const CycleGraphEdgeData({required this.from, required this.to, required this.branch, required this.state});
  final String from;
  final String to;

  /// 'true' or 'false' when this wire is one side of a condition, else null.
  final String? branch;
  final CycleEdgeState state;

  CycleGraphEdgeData withState(CycleEdgeState next) =>
      CycleGraphEdgeData(from: from, to: to, branch: branch, state: next);
}

class CycleGraphData {
  const CycleGraphData({required this.nodes, required this.edges, required this.takenBranchByNode});
  final List<CycleGraphNodeData> nodes;
  final List<CycleGraphEdgeData> edges;
  final Map<String, String> takenBranchByNode;
}

class CycleDecisionData {
  const CycleDecisionData({required this.stepNo, required this.revision, required this.decision, required this.decidedAt, required this.branchSide});
  final int stepNo;
  final int revision;
  final String? decision;
  final DateTime? decidedAt;
  final String? branchSide;
}

class CycleGraphStates {
  const CycleGraphStates(this.nodeStates, this.edgeStates, this.takenBranchByNode);
  final Map<String, CycleNodeState> nodeStates;
  final List<CycleEdgeState> edgeStates;
  final Map<String, String> takenBranchByNode;
}

/// Where the paper stands on the drawn graph, per node and per wire. The taken path is
/// found by walking the edges between the stages the paper really decided, in decision
/// order, so a false side taken lights exactly like a true side; a stage the paper could
/// still loop back to stays upcoming, never written off as not taken.
CycleGraphStates cycleGraphStates({
  required List<CycleGraphNodeData> nodes,
  required List<CycleGraphEdgeData> edges,
  required String status,
  required int? currentStep,
  required int revision,
  required List<CycleDecisionData> decisions,
}) {
  final byId = {for (final n in nodes) n.id: n};
  final byStep = <int, CycleGraphNodeData>{};
  for (final n in nodes) {
    if (n.kind == 'approval' && n.stepNo != null) byStep.putIfAbsent(n.stepNo!, () => n);
  }
  final outgoing = <String, List<int>>{};
  for (var i = 0; i < edges.length; i++) {
    if (!byId.containsKey(edges[i].from) || !byId.containsKey(edges[i].to)) continue;
    outgoing.putIfAbsent(edges[i].from, () => []).add(i);
  }

  final finished = status == 'APPROVED' || status == 'PAID';
  final inReview = status == 'IN_REVIEW';
  final draft = status == 'DRAFT';
  final returnedPaper = status.startsWith('RETURNED');

  final latest = <int, CycleDecisionData>{};
  for (final d in decisions) {
    if (d.revision != revision || d.decision == null) continue;
    final held = latest[d.stepNo];
    final at = d.decidedAt?.millisecondsSinceEpoch ?? 0;
    final heldAt = held?.decidedAt?.millisecondsSinceEpoch ?? 0;
    if (held == null || at >= heldAt) latest[d.stepNo] = d;
  }
  final visitedDecisions = latest.values.where((d) => d.decision == 'approved').toList()
    ..sort((a, b) {
      final byTime = (a.decidedAt?.millisecondsSinceEpoch ?? 0).compareTo(b.decidedAt?.millisecondsSinceEpoch ?? 0);
      return byTime != 0 ? byTime : a.stepNo.compareTo(b.stepNo);
    });
  final visitedSteps = visitedDecisions.map((d) => d.stepNo).toList();
  final visited = visitedSteps.toSet();
  final returnedSteps = latest.values.where((d) => d.decision == 'returned').map((d) => d.stepNo).toSet();
  final currentNode = inReview && currentStep != null ? byStep[currentStep] : null;

  Set<String> reachableFrom(String start) {
    final seen = <String>{start};
    final queue = <String>[start];
    while (queue.isNotEmpty) {
      final id = queue.removeAt(0);
      for (final i in outgoing[id] ?? const <int>[]) {
        if (seen.add(edges[i].to)) queue.add(edges[i].to);
      }
    }
    return seen;
  }

  List<int>? pathBetween(String fromId, String toId) {
    if (fromId == toId) return const [];
    final parent = <String, (int, String)>{};
    final seen = <String>{fromId};
    final queue = <String>[fromId];
    while (queue.isNotEmpty) {
      final id = queue.removeAt(0);
      for (final i in outgoing[id] ?? const <int>[]) {
        final to = edges[i].to;
        if (seen.contains(to)) continue;
        final target = byId[to]!;
        if (to != toId && (target.kind == 'approval' || target.kind == 'trigger')) continue;
        seen.add(to);
        parent[to] = (i, id);
        if (to == toId) {
          final path = <int>[];
          var cursor = toId;
          while (cursor != fromId) {
            final step = parent[cursor]!;
            path.insert(0, step.$1);
            cursor = step.$2;
          }
          return path;
        }
        queue.add(to);
      }
    }
    return null;
  }

  final trigger = nodes.where((n) => n.kind == 'trigger').firstOrNull;
  final anchors = <String>[];
  if (trigger != null && !draft) anchors.add(trigger.id);
  for (final stepNo in visitedSteps) {
    final node = byStep[stepNo];
    if (node != null && !anchors.contains(node.id)) anchors.add(node.id);
  }
  if (currentNode != null && !anchors.contains(currentNode.id)) anchors.add(currentNode.id);

  final edgeStates = List<CycleEdgeState>.filled(edges.length, CycleEdgeState.upcoming);
  final onPath = anchors.toSet();
  final takenBranchByNode = <String, String>{};
  void markPath(List<int> path, bool intoCurrent) {
    for (var position = 0; position < path.length; position++) {
      final i = path[position];
      onPath.add(edges[i].from);
      onPath.add(edges[i].to);
      edgeStates[i] = intoCurrent && position == path.length - 1 ? CycleEdgeState.current : CycleEdgeState.taken;
      final branch = edges[i].branch;
      if (branch != null && position == 0) takenBranchByNode[edges[i].from] = branch;
    }
  }

  for (var i = 0; i + 1 < anchors.length; i++) {
    final path = pathBetween(anchors[i], anchors[i + 1]);
    if (path != null) markPath(path, currentNode != null && anchors[i + 1] == currentNode.id);
  }

  // The side the engine recorded when a condition stage decided is ground truth.
  for (final stepNo in visitedSteps) {
    final side = latest[stepNo]?.branchSide;
    final node = byStep[stepNo];
    if (side == null || node == null) continue;
    takenBranchByNode[node.id] = side;
    for (final i in outgoing[node.id] ?? const <int>[]) {
      if (edges[i].branch == side && edgeStates[i] == CycleEdgeState.upcoming) {
        edgeStates[i] = CycleEdgeState.taken;
        onPath.add(edges[i].to);
      }
    }
  }

  // A finished paper whose last stage is a condition took the side that ends the cycle,
  // claimed only when exactly one side fits.
  if (finished && anchors.isNotEmpty) {
    final last = byId[anchors.last]!;
    final sides = (outgoing[last.id] ?? const <int>[]).where((i) => edges[i].branch != null).toList();
    if (sides.isNotEmpty && !takenBranchByNode.containsKey(last.id)) {
      final ending = sides.where((i) {
        final downstream = reachableFrom(edges[i].to);
        return !downstream.any((id) {
          final node = byId[id]!;
          return node.kind == 'approval' && node.stepNo != null && !visited.contains(node.stepNo);
        });
      }).toList();
      if (ending.length == 1) {
        final i = ending.single;
        takenBranchByNode[last.id] = edges[i].branch!;
        edgeStates[i] = CycleEdgeState.taken;
        var cursor = edges[i].to;
        onPath.add(cursor);
        while (true) {
          final next = (outgoing[cursor] ?? const <int>[])
              .where((j) => byId[edges[j].to]!.kind != 'approval' && edgeStates[j] != CycleEdgeState.taken)
              .firstOrNull;
          if (next == null) break;
          edgeStates[next] = CycleEdgeState.taken;
          cursor = edges[next].to;
          if (!onPath.add(cursor)) break;
        }
      }
    } else if (sides.isEmpty) {
      for (final i in outgoing[last.id] ?? const <int>[]) {
        if (byId[edges[i].to]!.kind != 'approval') {
          edgeStates[i] = CycleEdgeState.taken;
          onPath.add(edges[i].to);
        }
      }
    }
  }

  final aheadOfCurrent = currentNode == null ? null : reachableFrom(currentNode.id);
  final nodeStates = <String, CycleNodeState>{};
  for (final node in nodes) {
    if (node.kind == 'trigger') {
      nodeStates[node.id] = draft ? CycleNodeState.current : CycleNodeState.completed;
    } else if (node.kind == 'approval' && node.stepNo != null) {
      if (currentNode != null && node.id == currentNode.id) {
        nodeStates[node.id] = CycleNodeState.current;
      } else if (visited.contains(node.stepNo)) {
        nodeStates[node.id] = CycleNodeState.completed;
      } else if (returnedPaper && returnedSteps.contains(node.stepNo)) {
        nodeStates[node.id] = CycleNodeState.returned;
      } else if (finished) {
        nodeStates[node.id] = CycleNodeState.notTaken;
      } else if (inReview && aheadOfCurrent != null && !aheadOfCurrent.contains(node.id)) {
        nodeStates[node.id] = CycleNodeState.notTaken;
      } else {
        nodeStates[node.id] = CycleNodeState.upcoming;
      }
    } else if (onPath.contains(node.id) && !draft) {
      nodeStates[node.id] = CycleNodeState.completed;
    } else if (finished) {
      nodeStates[node.id] = CycleNodeState.notTaken;
    } else if (inReview && aheadOfCurrent != null && !aheadOfCurrent.contains(node.id)) {
      nodeStates[node.id] = CycleNodeState.notTaken;
    } else {
      nodeStates[node.id] = CycleNodeState.upcoming;
    }
  }

  for (var i = 0; i < edges.length; i++) {
    if (edgeStates[i] == CycleEdgeState.taken || edgeStates[i] == CycleEdgeState.current) continue;
    final taken = takenBranchByNode[edges[i].from];
    if (edges[i].branch != null && taken != null && edges[i].branch != taken) {
      edgeStates[i] = CycleEdgeState.notTaken;
    } else if (nodeStates[edges[i].to] == CycleNodeState.notTaken || nodeStates[edges[i].from] == CycleNodeState.notTaken) {
      edgeStates[i] = CycleEdgeState.notTaken;
    }
  }

  return CycleGraphStates(nodeStates, edgeStates, takenBranchByNode);
}

List<JsonMap> _maps(Object? value) =>
    (value as List<dynamic>? ?? const []).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();

CycleNodeState _nodeState(Object? raw) => switch (raw) {
      'completed' => CycleNodeState.completed,
      'current' => CycleNodeState.current,
      'not_taken' => CycleNodeState.notTaken,
      'returned' => CycleNodeState.returned,
      _ => CycleNodeState.upcoming,
    };

CycleEdgeState _edgeState(Object? raw) => switch (raw) {
      'taken' => CycleEdgeState.taken,
      'current' => CycleEdgeState.current,
      'not_taken' => CycleEdgeState.notTaken,
      _ => CycleEdgeState.upcoming,
    };

/// The graph to draw for this paper: the server's saved canvas with its states when it
/// sent one, otherwise a linear canvas synthesised from the stages, states derived here.
CycleGraphData graphForDocument(JsonMap doc) {
  final sent = doc['cycleGraph'];
  if (sent is Map) {
    final graph = Map<String, dynamic>.from(sent);
    final nodes = _maps(graph['nodes'])
        .map((n) => CycleGraphNodeData(
              id: '${n['id']}',
              kind: '${n['kind']}',
              label: '${n['label'] ?? ''}',
              posX: (n['posX'] as num?)?.toDouble() ?? 0,
              posY: (n['posY'] as num?)?.toDouble() ?? 0,
              ownerName: n['ownerName'] as String?,
              ownerRole: n['ownerRole'] as String?,
              stepNo: (n['stepNo'] as num?)?.toInt(),
              hasCondition: n['condition'] != null,
              requiresSignature: n['requiresSignature'] == true,
              state: _nodeState(n['state']),
            ))
        .toList();
    if (nodes.isNotEmpty) {
      final takenRaw = graph['takenBranchByNode'];
      return CycleGraphData(
        nodes: nodes,
        edges: _maps(graph['edges'])
            .map((e) => CycleGraphEdgeData(from: '${e['from']}', to: '${e['to']}', branch: e['branch'] as String?, state: _edgeState(e['state'])))
            .toList(),
        takenBranchByNode: takenRaw is Map
            ? takenRaw.map((k, v) => MapEntry('$k', '$v'))
            : const {},
      );
    }
  }
  final stages = _maps(doc['workflowSteps'])..sort((a, b) => ((a['stepNo'] as num?) ?? 0).compareTo((b['stepNo'] as num?) ?? 0));
  final nodes = <CycleGraphNodeData>[
    const CycleGraphNodeData(
      id: 'trigger', kind: 'trigger', label: 'canvas.triggerLabel', posX: 40, posY: 40,
      ownerName: null, ownerRole: null, stepNo: null, hasCondition: false,
      requiresSignature: false, state: CycleNodeState.upcoming,
    ),
    for (var i = 0; i < stages.length; i++)
      CycleGraphNodeData(
        id: 'stage-${stages[i]['stepNo']}',
        kind: 'approval',
        label: '${stages[i]['roleCode'] ?? 'canvas.personLabel'}',
        posX: 380.0 + (i % 3) * 340,
        posY: 40.0 + (i ~/ 3) * 180,
        ownerName: stages[i]['assigneeName'] as String?,
        ownerRole: stages[i]['roleCode'] as String?,
        stepNo: (stages[i]['stepNo'] as num?)?.toInt(),
        hasCondition: false,
        requiresSignature: stages[i]['requiresSignature'] == true,
        state: CycleNodeState.upcoming,
      ),
  ];
  final edges = <CycleGraphEdgeData>[
    for (var i = 0; i + 1 < nodes.length; i++)
      CycleGraphEdgeData(from: nodes[i].id, to: nodes[i + 1].id, branch: null, state: CycleEdgeState.upcoming),
  ];
  final states = cycleGraphStates(
    nodes: nodes,
    edges: edges,
    status: '${doc['status']}',
    currentStep: (doc['currentStep'] as num?)?.toInt(),
    revision: (doc['revision'] as num?)?.toInt() ?? 1,
    decisions: _maps(doc['steps'])
        .map((s) => CycleDecisionData(
              stepNo: (s['step_no'] as num?)?.toInt() ?? 0,
              revision: (s['revision'] as num?)?.toInt() ?? 1,
              decision: s['decision'] as String?,
              decidedAt: s['decided_at'] == null ? null : DateTime.tryParse('${s['decided_at']}'),
              branchSide: s['branch_side'] as String?,
            ))
        .toList(),
  );
  return CycleGraphData(
    nodes: nodes.map((n) => n.withState(states.nodeStates[n.id] ?? CycleNodeState.upcoming)).toList(),
    edges: [for (var i = 0; i < edges.length; i++) edges[i].withState(states.edgeStates[i])],
    takenBranchByNode: states.takenBranchByNode,
  );
}

const double _nodeW = 224;
const double _nodeH = 92;
const double _pad = 28;

/// The live graph as a section of the document screen, with its legend under it.
class CycleGraphSection extends StatelessWidget {
  const CycleGraphSection({super.key, required this.doc, required this.t});
  final JsonMap doc;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final graph = graphForDocument(doc);
    if (graph.nodes.length < 2) return const SizedBox.shrink();
    final current = graph.nodes.where((n) => n.state == CycleNodeState.current).firstOrNull;
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s4),
      child: FlowCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          CardTitle(t('flow.cycleTitle'), icon: LucideIcons.workflow),
          if (current != null)
            Padding(
              padding: const EdgeInsets.only(bottom: Tk.s2),
              child: Text('${t('flow.graphCurrent')}: ${_labelOf(current, t)}',
                  style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.accentStrong)),
            ),
          _GraphBoard(doc: doc, graph: graph, t: t, height: 340, expandable: true),
          const SizedBox(height: Tk.s3),
          Wrap(spacing: Tk.s4, runSpacing: Tk.s1, children: [
            _LegendSwatch(state: CycleNodeState.completed, label: t('flow.graphCompleted')),
            _LegendSwatch(state: CycleNodeState.current, label: t('flow.graphCurrent')),
            _LegendSwatch(state: CycleNodeState.upcoming, label: t('flow.graphUpcoming')),
            _LegendSwatch(state: CycleNodeState.notTaken, label: t('flow.graphNotTaken')),
          ]),
          const SizedBox(height: Tk.s1),
          Text(t('flow.graphHint'), style: flowText(Tk.tXs, color: Palette.subtle)),
        ]),
      ),
    );
  }
}

String _labelOf(CycleGraphNodeData node, Strings t) {
  if (node.ownerName != null && node.ownerName!.isNotEmpty) return Strings.iso(node.ownerName!);
  if (node.label.startsWith('canvas.')) return t(node.label);
  if (node.ownerRole != null && node.label == node.ownerRole) {
    final named = t('roles.${node.ownerRole}');
    return named == 'roles.${node.ownerRole}' ? node.ownerRole! : named;
  }
  return node.label;
}

class _LegendSwatch extends StatelessWidget {
  const _LegendSwatch({required this.state, required this.label});
  final CycleNodeState state;
  final String label;

  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Container(
          width: 14,
          height: 10,
          decoration: BoxDecoration(
            color: switch (state) {
              CycleNodeState.completed => Palette.surfaceMuted,
              CycleNodeState.current => Palette.accentSoft,
              CycleNodeState.upcoming => Palette.surfaceRaised,
              _ => Palette.surface,
            },
            border: Border.all(
              color: state == CycleNodeState.current ? Palette.accent : Palette.borderStrong,
              width: state == CycleNodeState.current ? 2 : 1,
            ),
            borderRadius: BorderRadius.circular(Tk.rXs),
          ),
        ),
        const SizedBox(width: Tk.s1),
        Text(label, style: flowText(Tk.tXs, color: Palette.muted)),
      ]);
}

class _GraphBoard extends StatefulWidget {
  const _GraphBoard({required this.doc, required this.graph, required this.t, required this.height, required this.expandable});
  final JsonMap doc;
  final CycleGraphData graph;
  final Strings t;
  final double height;
  final bool expandable;

  @override
  State<_GraphBoard> createState() => _GraphBoardState();
}

class _GraphBoardState extends State<_GraphBoard> with SingleTickerProviderStateMixin {
  final TransformationController _transform = TransformationController();
  late final AnimationController _pulse = AnimationController(vsync: this, duration: const Duration(milliseconds: 1600))..repeat();
  String? _fittedFor;
  Size _viewport = Size.zero;

  @override
  void dispose() {
    _transform.dispose();
    _pulse.dispose();
    super.dispose();
  }

  ({List<({CycleGraphNodeData node, Offset at})> placed, double width, double height}) get _layout {
    final nodes = widget.graph.nodes;
    final minX = nodes.map((n) => n.posX).reduce(math.min);
    final minY = nodes.map((n) => n.posY).reduce(math.min);
    final placed = nodes.map((n) => (node: n, at: Offset(n.posX - minX + _pad, n.posY - minY + _pad))).toList();
    final width = placed.map((p) => p.at.dx + _nodeW).reduce(math.max) + _pad;
    final height = placed.map((p) => p.at.dy + _nodeH).reduce(math.max) + _pad;
    return (placed: placed, width: width, height: height);
  }

  void _fit() {
    if (_viewport == Size.zero) return;
    final layout = _layout;
    final zoom = math.max(0.2, math.min(1.0, math.min(_viewport.width / layout.width, _viewport.height / layout.height)));
    final tx = (_viewport.width - layout.width * zoom) / 2;
    final ty = (_viewport.height - layout.height * zoom) / 2;
    _transform.value = Matrix4.diagonal3Values(zoom, zoom, 1)..setTranslationRaw(tx, ty, 0);
  }

  void _zoomBy(double factor) {
    if (_viewport == Size.zero) return;
    final current = _transform.value.getMaxScaleOnAxis();
    final zoom = (current * factor).clamp(0.2, 2.5);
    final scale = zoom / current;
    final cx = _viewport.width / 2;
    final cy = _viewport.height / 2;
    final m = _transform.value;
    final tx = cx - (cx - m.getTranslation().x) * scale;
    final ty = cy - (cy - m.getTranslation().y) * scale;
    _transform.value = Matrix4.diagonal3Values(zoom, zoom, 1)..setTranslationRaw(tx, ty, 0);
  }

  Future<void> _expand() async {
    final t = widget.t;
    await Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (context) => Scaffold(
        appBar: FlowTopBar(
          leading: RoundIconButton(
            icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
            tooltip: t('canvas.exitFullscreen'),
            onPressed: () => Navigator.of(context).maybePop(),
          ),
        ),
        body: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: Tk.s2),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t('flow.cycleTitle'), style: flowText(Tk.tLg, w: FontWeight.w600)),
            _GraphBoard(
              doc: widget.doc,
              graph: widget.graph,
              t: t,
              height: MediaQuery.sizeOf(context).height - 220,
              expandable: false,
            ),
          ]),
        ),
      ),
    ));
  }

  String _stateLabel(CycleNodeState state) => switch (state) {
        CycleNodeState.current => widget.t('flow.graphCurrent'),
        CycleNodeState.completed => widget.t('flow.graphCompleted'),
        CycleNodeState.notTaken => widget.t('flow.graphNotTaken'),
        CycleNodeState.returned => widget.t('flow.returned'),
        CycleNodeState.upcoming => widget.t('flow.graphUpcoming'),
      };

  String _subLine(CycleGraphNodeData node) {
    final t = widget.t;
    final parts = <String>[];
    if (node.stepNo != null) parts.add(t('flow.stage').replaceAll('{n}', '${node.stepNo}'));
    if (node.state == CycleNodeState.current) {
      final holders = _maps(widget.doc['pendingHolders']).map((h) => '${h['name'] ?? ''}').where((n) => n.isNotEmpty).join(t('detailNameSep'));
      parts.add(holders.isEmpty ? _stateLabel(node.state) : Strings.iso(holders));
    } else if (node.state == CycleNodeState.completed && node.stepNo != null) {
      final revision = (widget.doc['revision'] as num?)?.toInt() ?? 1;
      final decided = _maps(widget.doc['steps'])
          .where((s) => (s['step_no'] as num?)?.toInt() == node.stepNo && (s['revision'] as num?)?.toInt() == revision && s['decision'] == 'approved' && s['assignee_name'] != null)
          .firstOrNull;
      parts.add(decided == null
          ? _stateLabel(node.state)
          : t('flow.approvedByNoDate').replaceAll('{name}', Strings.iso('${decided['assignee_name']}')));
    } else {
      parts.add(_stateLabel(node.state));
    }
    return parts.join(' · ');
  }

  @override
  Widget build(BuildContext context) {
    final layout = _layout;
    final byId = {for (final p in layout.placed) p.node.id: p.at};
    final signature = widget.graph.nodes.map((n) => n.id).join('|');
    return Column(children: [
      Row(mainAxisAlignment: MainAxisAlignment.end, children: [
        IconButton(tooltip: widget.t('canvas.zoomOut'), icon: const Icon(LucideIcons.minus, size: 16), onPressed: () => _zoomBy(1 / 1.25)),
        IconButton(tooltip: widget.t('canvas.zoomIn'), icon: const Icon(LucideIcons.plus, size: 16), onPressed: () => _zoomBy(1.25)),
        IconButton(tooltip: widget.t('canvas.fit'), icon: const Icon(LucideIcons.scan, size: 16), onPressed: _fit),
        if (widget.expandable)
          IconButton(tooltip: widget.t('canvas.fullscreen'), icon: const Icon(LucideIcons.maximize2, size: 16), onPressed: _expand),
      ]),
      Container(
        height: widget.height,
        decoration: BoxDecoration(
          color: Palette.bg,
          border: Border.all(color: Palette.ruleSoft),
          borderRadius: BorderRadius.circular(Tk.rMd),
        ),
        clipBehavior: Clip.antiAlias,
        child: LayoutBuilder(builder: (context, box) {
          _viewport = Size(box.maxWidth, box.maxHeight.isFinite ? box.maxHeight : widget.height);
          // Fit when the board first has a size and when the drawn graph itself changes;
          // a live poll moving the highlight never moves the reader's pan or zoom.
          if (_fittedFor != signature) {
            _fittedFor = signature;
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (mounted) _fit();
            });
          }
          return Directionality(
            textDirection: TextDirection.ltr,
            child: InteractiveViewer(
              transformationController: _transform,
              constrained: false,
              boundaryMargin: const EdgeInsets.all(400),
              minScale: 0.2,
              maxScale: 2.5,
              child: SizedBox(
                width: layout.width,
                height: layout.height,
                child: AnimatedBuilder(
                  animation: _pulse,
                  builder: (context, _) => Stack(children: [
                    Positioned.fill(
                      child: CustomPaint(
                        painter: _WirePainter(graph: widget.graph, byId: byId, phase: _pulse.value),
                      ),
                    ),
                    for (final edge in widget.graph.edges)
                      if (edge.branch != null && byId[edge.from] != null && byId[edge.to] != null)
                        Positioned(
                          left: _branchLabelAt(byId[edge.from]!, byId[edge.to]!).dx - 52,
                          top: _branchLabelAt(byId[edge.from]!, byId[edge.to]!).dy - 11,
                          width: 104,
                          child: Center(child: _BranchChip(edge: edge, t: widget.t)),
                        ),
                    for (final placed in layout.placed)
                      Positioned(
                        left: placed.at.dx,
                        top: placed.at.dy,
                        width: _nodeW,
                        height: _nodeH,
                        child: _NodeCard(
                          node: placed.node,
                          label: _labelOf(placed.node, widget.t),
                          subLine: _subLine(placed.node),
                          takenSide: widget.graph.takenBranchByNode[placed.node.id],
                          pulse: _pulse.value,
                          t: widget.t,
                        ),
                      ),
                  ]),
                ),
              ),
            ),
          );
        }),
      ),
    ]);
  }
}

Offset _branchLabelAt(Offset from, Offset to) {
  final x1 = from.dx + _nodeW;
  final y1 = from.dy + _nodeH / 2;
  final x2 = to.dx;
  final y2 = to.dy + _nodeH / 2;
  if (x2 >= x1 - 8) return Offset((x1 + x2) / 2, (y1 + y2) / 2);
  final sag = math.max(from.dy, to.dy) + _nodeH + 48;
  return Offset((from.dx + to.dx) / 2 + _nodeW / 2, sag - 8);
}

class _BranchChip extends StatelessWidget {
  const _BranchChip({required this.edge, required this.t});
  final CycleGraphEdgeData edge;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final live = edge.state == CycleEdgeState.taken || edge.state == CycleEdgeState.current;
    return Opacity(
      opacity: edge.state == CycleEdgeState.notTaken ? 0.55 : 1,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: Tk.s2, vertical: 1),
        decoration: BoxDecoration(
          color: live ? Palette.accentSoft : Palette.surfaceRaised,
          border: Border.all(color: live ? Palette.accent : Palette.rule),
          borderRadius: BorderRadius.circular(Tk.rPill),
        ),
        child: Text(
          t('canvas.branch.${edge.branch}'),
          style: flowText(Tk.t2xs, w: FontWeight.w600, color: live ? Palette.accentStrong : Palette.muted),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      ),
    );
  }
}

class _NodeCard extends StatelessWidget {
  const _NodeCard({required this.node, required this.label, required this.subLine, required this.takenSide, required this.pulse, required this.t});
  final CycleGraphNodeData node;
  final String label;
  final String subLine;
  final String? takenSide;
  final double pulse;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final state = node.state;
    final icon = switch (state) {
      CycleNodeState.completed => LucideIcons.check,
      CycleNodeState.returned => LucideIcons.undo2,
      _ => switch (node.kind) {
          'trigger' => LucideIcons.play,
          'action' => LucideIcons.zap,
          'approval' => LucideIcons.userCheck,
          _ => LucideIcons.circle,
        },
    };
    // The breathing ring: full animation always, the paper is alive on this graph.
    final breathe = 0.5 + 0.5 * math.sin(pulse * 2 * math.pi);
    return Semantics(
      label: '$label — $subLine',
      child: Opacity(
        opacity: state == CycleNodeState.notTaken ? 0.48 : 1,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: Tk.s2),
          decoration: BoxDecoration(
            color: switch (state) {
              CycleNodeState.completed => Palette.surfaceMuted,
              CycleNodeState.current => Palette.accentSoft,
              CycleNodeState.returned => Palette.warningBg,
              CycleNodeState.notTaken => Palette.surface,
              CycleNodeState.upcoming => Palette.surfaceRaised,
            },
            border: Border.all(
              color: switch (state) {
                CycleNodeState.current => Palette.accent,
                CycleNodeState.returned => Palette.warning,
                CycleNodeState.completed => Palette.borderStrong,
                _ => Palette.borderStrong,
              },
              width: state == CycleNodeState.current ? 2 : 1,
            ),
            borderRadius: BorderRadius.circular(Tk.rMd),
            boxShadow: state == CycleNodeState.current
                ? [BoxShadow(color: Palette.accentLine.withValues(alpha: 0.25 + 0.45 * breathe), blurRadius: 6 + 10 * breathe, spreadRadius: 1 + 3 * breathe)]
                : null,
          ),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Container(
              width: 30,
              height: 30,
              decoration: BoxDecoration(
                color: switch (state) {
                  CycleNodeState.current => Palette.accent,
                  CycleNodeState.completed => Palette.successBg,
                  CycleNodeState.returned => Palette.warningBg,
                  _ => Palette.surfaceMuted,
                },
                borderRadius: BorderRadius.circular(Tk.rSm),
              ),
              child: Icon(
                icon,
                size: 16,
                color: switch (state) {
                  CycleNodeState.current => Palette.accentInk,
                  CycleNodeState.completed => Palette.success,
                  CycleNodeState.returned => Palette.warning,
                  _ => Palette.muted,
                },
              ),
            ),
            const SizedBox(width: Tk.s2),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(
                  label,
                  style: flowText(Tk.tSm, w: FontWeight.w600, color: state == CycleNodeState.current ? Palette.accentStrong : Palette.text),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                Text(subLine, style: flowText(Tk.t2xs, color: Palette.muted), maxLines: 1, overflow: TextOverflow.ellipsis),
                if (node.hasCondition || node.requiresSignature)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Wrap(spacing: Tk.s1, children: [
                      if (node.hasCondition)
                        _Chip(icon: LucideIcons.gitBranch, label: takenSide == null ? t('canvas.condition') : t('canvas.branch.$takenSide')),
                      if (node.requiresSignature) _Chip(label: t('flow.needsSignature')),
                    ]),
                  ),
              ]),
            ),
            if (state == CycleNodeState.current)
              Container(
                width: 9,
                height: 9,
                decoration: BoxDecoration(
                  color: Palette.accent.withValues(alpha: 0.55 + 0.45 * breathe),
                  shape: BoxShape.circle,
                  border: Border.all(color: Palette.surfaceRaised, width: 1.5),
                ),
              ),
          ]),
        ),
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({this.icon, required this.label});
  final IconData? icon;
  final String label;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 4),
        decoration: BoxDecoration(border: Border.all(color: Palette.rule), borderRadius: BorderRadius.circular(Tk.rXs)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Icon(icon, size: 11, color: Palette.muted), const SizedBox(width: 3)],
          Flexible(child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: flowText(10, color: Palette.muted))),
        ]),
      );
}

class _WirePainter extends CustomPainter {
  const _WirePainter({required this.graph, required this.byId, required this.phase});
  final CycleGraphData graph;
  final Map<String, Offset> byId;
  final double phase;

  Path _path(Offset from, Offset to) {
    final x1 = from.dx + _nodeW;
    final y1 = from.dy + _nodeH / 2;
    final x2 = to.dx;
    final y2 = to.dy + _nodeH / 2;
    final path = Path();
    if (x2 >= x1 - 8) {
      final bend = math.max(40.0, (x2 - x1).abs() / 2);
      path
        ..moveTo(x1, y1)
        ..cubicTo(x1 + bend, y1, x2 - bend, y2, x2, y2);
    } else {
      final bx1 = from.dx + _nodeW / 2;
      final by1 = from.dy + _nodeH;
      final bx2 = to.dx + _nodeW / 2;
      final by2 = to.dy + _nodeH;
      final sag = math.max(by1, by2) + 48;
      path
        ..moveTo(bx1, by1)
        ..cubicTo(bx1, sag, bx2, sag, bx2, by2);
    }
    return path;
  }

  void _dashed(Canvas canvas, Path path, Paint paint, double dash, double gap, double offset) {
    for (final metric in path.computeMetrics()) {
      var distance = -offset % (dash + gap);
      while (distance < metric.length) {
        final start = math.max(0.0, distance);
        final end = math.min(metric.length, distance + dash);
        if (end > start) canvas.drawPath(metric.extractPath(start, end), paint);
        distance += dash + gap;
      }
    }
  }

  @override
  void paint(Canvas canvas, Size size) {
    for (final edge in graph.edges) {
      final from = byId[edge.from];
      final to = byId[edge.to];
      if (from == null || to == null) continue;
      final path = _path(from, to);
      final paint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round;
      switch (edge.state) {
        case CycleEdgeState.taken:
          paint
            ..color = Palette.accent
            ..strokeWidth = 2.2;
          canvas.drawPath(path, paint);
        case CycleEdgeState.current:
          paint
            ..color = Palette.accent
            ..strokeWidth = 2.2;
          canvas.drawPath(path, paint);
          // The travelling dash: the paper is on this wire now.
          final flow = Paint()
            ..style = PaintingStyle.stroke
            ..strokeCap = StrokeCap.round
            ..color = Palette.accentStrong
            ..strokeWidth = 2.8;
          _dashed(canvas, path, flow, 7, 13, phase * 20);
        case CycleEdgeState.upcoming:
          paint
            ..color = Palette.borderStrong.withValues(alpha: 0.75)
            ..strokeWidth = 1.6;
          _dashed(canvas, path, paint, 5, 5, 0);
        case CycleEdgeState.notTaken:
          paint
            ..color = Palette.rule.withValues(alpha: 0.55)
            ..strokeWidth = 1.6;
          _dashed(canvas, path, paint, 2, 6, 0);
      }
      // Arrowhead at the arriving end, pointing along the wire.
      final metric = path.computeMetrics().firstOrNull;
      if (metric != null && metric.length > 0) {
        final tangent = metric.getTangentForOffset(metric.length);
        if (tangent != null) {
          final angle = math.atan2(tangent.vector.dy, tangent.vector.dx);
          final tip = tangent.position;
          final head = Path()
            ..moveTo(tip.dx, tip.dy)
            ..lineTo(tip.dx - 9 * math.cos(angle - 0.42), tip.dy - 9 * math.sin(angle - 0.42))
            ..lineTo(tip.dx - 9 * math.cos(angle + 0.42), tip.dy - 9 * math.sin(angle + 0.42))
            ..close();
          canvas.drawPath(head, Paint()..color = edge.state == CycleEdgeState.notTaken ? Palette.rule : Palette.borderStrong);
        }
      }
    }
  }

  @override
  bool shouldRepaint(_WirePainter old) => old.graph != graph || old.phase != phase;
}
