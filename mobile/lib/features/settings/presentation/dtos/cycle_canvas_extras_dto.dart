import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// The web canvas extras (#1/#3/#4/#5/#6) as pure board logic for the
/// phone's list board: template presets, live route validation, the
/// test-route walk, tidy positions and undo history. Nothing here
/// talks to the server; the cubit owns the board these read.

/// One named starting point (#1), mirroring the web gallery: a reviewed
/// role order plus an optional over-threshold approver, applied through
/// the autobuild endpoint onto the board unsaved for review.
class CycleTemplateDto {
  const CycleTemplateDto({
    required this.id,
    required this.nameKey,
    required this.roleCodes,
    this.threshold,
    this.thresholdRole,
  });

  final String id;
  final String nameKey;

  /// Approver role codes in order, comma-joined as the web lists them.
  final String roleCodes;
  List<String> get roles => roleCodes.split(',');
  final num? threshold;
  final String? thresholdRole;

  static const all = [
    CycleTemplateDto(
      id: 'simple',
      nameKey: 'canvasTemplateSimple',
      roleCodes: 'dept_manager,finance_manager',
    ),
    CycleTemplateDto(
      id: 'payment',
      nameKey: 'canvasTemplatePayment',
      roleCodes: 'accountant,accounts_supervisor,finance_manager',
      threshold: 50000,
      thresholdRole: 'cfo',
    ),
    CycleTemplateDto(
      id: 'purchase',
      nameKey: 'canvasTemplatePurchase',
      roleCodes: 'purchasing_officer,purchasing_manager,finance_manager',
      threshold: 100000,
      thresholdRole: 'gm',
    ),
    CycleTemplateDto(
      id: 'executive',
      nameKey: 'canvasTemplateExecutive',
      roleCodes: 'finance_manager,cfo,gm',
    ),
  ];

  /// Offered only when every role it names exists in this catalogue.
  static List<CycleTemplateDto> available(List<String> catalogueRoles) => [
    for (final template in all)
      if (template.roles.every(catalogueRoles.contains) &&
          (template.thresholdRole == null ||
              catalogueRoles.contains(template.thresholdRole)))
        template,
  ];
}

/// Live validation (#3): the save refusals plus the web route rules
/// (duplicate/dangling/self wires, branch sides, unreachable cards),
/// checked on every edit so the offending card can be marked red
/// before Save, not after a server refusal.
List<CycleEditorIssue> cycleLiveIssues(CycleBoardDto board) {
  final issues = [...board.saveDto.issues];
  final ids = <String>{};
  for (final node in board.nodes) {
    if (!ids.add(node.id)) {
      issues.add(CycleEditorIssue(node.id, 'canvas.validation.duplicateId'));
    }
  }
  final wires = <String>{};
  for (final edge in board.edges) {
    if (!wires.add('${edge.from}->${edge.to}:${edge.branch ?? ''}')) {
      issues.add(
        CycleEditorIssue(edge.from, 'canvas.validation.duplicateEdge'),
      );
    }
    if (!ids.contains(edge.from) || !ids.contains(edge.to)) {
      issues.add(const CycleEditorIssue('', 'canvas.validation.danglingEdge'));
    }
    if (edge.from == edge.to) {
      issues.add(CycleEditorIssue(edge.from, 'canvas.validation.selfEdge'));
    }
  }
  for (final node in board.nodes) {
    final outgoing = board.edges.where((edge) => edge.from == node.id);
    final sides = outgoing.where(
      (edge) => edge.branch == 'true' || edge.branch == 'false',
    );
    if (node.isSubflow || node.condition != null) {
      final oneEach =
          sides.where((edge) => edge.branch == 'true').length == 1 &&
          sides.where((edge) => edge.branch == 'false').length == 1;
      if (outgoing.length != 2 || !oneEach) {
        issues.add(CycleEditorIssue(node.id, 'canvas.validation.branchSides'));
      }
    } else if (outgoing.any((edge) => edge.branch != null)) {
      issues.add(
        CycleEditorIssue(node.id, 'canvas.validation.branchWithoutCondition'),
      );
    } else if (outgoing.length > 1) {
      issues.add(
        CycleEditorIssue(node.id, 'canvas.validation.tooManyOutgoing'),
      );
    }
  }
  issues.addAll(_unreachable(board, ids));
  return issues;
}

List<CycleEditorIssue> _unreachable(CycleBoardDto board, Set<String> ids) {
  if (board.nodes.length <= 1) return const [];
  final pointedAt = {for (final edge in board.edges) edge.to};
  final triggers = board.nodes.where((node) => node.isTrigger).toList();
  final roots = triggers.isNotEmpty
      ? triggers
      : board.nodes.where((node) => !pointedAt.contains(node.id)).toList();
  final visited = <String>{};
  final queue = [for (final root in roots) root.id];
  while (queue.isNotEmpty) {
    final id = queue.removeAt(0);
    if (!visited.add(id) || !ids.contains(id)) continue;
    for (final edge in board.edges) {
      if (edge.from == id) queue.add(edge.to);
    }
  }
  return [
    for (final node in board.nodes)
      if (!visited.contains(node.id))
        CycleEditorIssue(
          node.id,
          'canvas.validation.unreachable',
          isWarning: true,
        ),
  ];
}

/// Appends a node comment (#8), capped at the web's 50 notes of 500
/// characters, and marks the config key for the save overlay.
void appendNodeComment(
  CycleEditorNodeDto node, {
  required String authorId,
  required String authorName,
  required String body,
}) {
  final text = body.trim();
  if (text.isEmpty) return;
  final next = [
    ...node.comments,
    CycleNodeCommentDto(
      id: 'c-${DateTime.now().millisecondsSinceEpoch}',
      authorId: authorId,
      authorName: authorName,
      body: text.length > 500 ? text.substring(0, 500) : text,
      at: DateTime.now().toUtc().toIso8601String(),
    ),
  ];
  node.comments = next.length > 50 ? next.sublist(next.length - 50) : next;
  node.touch('comments');
}

/// A card's live-check severity: true when an error flags it (red),
/// false for a warning only (amber), null when clean.
bool? cycleIssueSeverity(List<CycleEditorIssue> issues, String nodeId) {
  var warning = false;
  for (final issue in issues) {
    if (issue.nodeId != nodeId) continue;
    if (!issue.isWarning) return true;
    warning = true;
  }
  return warning ? false : null;
}
