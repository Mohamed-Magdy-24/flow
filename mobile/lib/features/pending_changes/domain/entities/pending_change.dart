/// Maker-checker (separation of duties): a privilege change that widens what
/// someone may do waits here for a second person — neither the maker nor a
/// beneficiary — before it applies.
enum PendingChangeKind {
  rules('rules'),
  role('role'),
  capability('capability'),
  accountAccess('account-access'),
  paperPermissions('paper-permissions'),
  accessRequest('access-request'),
  configImport('config-import'),
  unknown('');

  const PendingChangeKind(this.wire);
  final String wire;

  String get labelKey => 'pendingChanges.kind.$wire';

  static PendingChangeKind parse(String wire) => values.firstWhere(
    (kind) => kind.wire == wire,
    orElse: () => PendingChangeKind.unknown,
  );
}

enum PendingChangeStatus {
  pending,
  approved,
  rejected,
  cancelled,
  conflict,
  unknown;

  String get labelKey => 'pendingChanges.status.$name';

  static PendingChangeStatus parse(String wire) => values.firstWhere(
    (status) => status.name == wire,
    orElse: () => PendingChangeStatus.unknown,
  );
}

enum PendingDiffDirection {
  expansion,
  restrictive,
  neutral,
  unknown;

  String get labelKey => 'pendingChanges.direction.$name';

  static PendingDiffDirection parse(String wire) => values.firstWhere(
    (direction) => direction.name == wire,
    orElse: () => PendingDiffDirection.unknown,
  );
}

/// One line of a proposal: what it was, what it becomes, which way access moves.
class PendingDiffEntry {
  const PendingDiffEntry({
    required this.path,
    required this.before,
    required this.after,
    required this.direction,
    required this.reason,
  });

  final String path;
  final String before;
  final String after;
  final PendingDiffDirection direction;
  final String reason;
}

class PendingChange {
  const PendingChange({
    required this.id,
    required this.kind,
    required this.operation,
    required this.status,
    required this.makerId,
    required this.makerName,
    required this.checkerName,
    required this.classification,
    required this.selfBenefit,
    required this.lockoutRisk,
    required this.reasons,
    required this.diff,
    required this.decisionNote,
    required this.createdAt,
  });

  final String id;
  final PendingChangeKind kind;
  final String operation;
  final PendingChangeStatus status;
  final String makerId;
  final String makerName;
  final String checkerName;
  final String classification;
  final bool selfBenefit;
  final bool lockoutRisk;
  final List<String> reasons;
  final List<PendingDiffEntry> diff;
  final String decisionNote;
  final String createdAt;

  bool get waiting => status == PendingChangeStatus.pending;
  String get classificationKey =>
      'pendingChanges.classification.$classification';
}

/// The queue as the server answers it: the proposals and the waiting count.
class PendingChangeQueue {
  const PendingChangeQueue({required this.items, required this.pending});
  final List<PendingChange> items;
  final int pending;
}

/// The 202 answer of a write held for a checker; null means it applied at once.
class PendingOutcome {
  const PendingOutcome({required this.requestId, required this.diff});
  final String requestId;
  final List<PendingDiffEntry> diff;
}

enum PendingDecision {
  approve,
  reject,
  cancel;

  String get titleKey => 'pendingChanges.${name}Title';
  String get hintKey => 'pendingChanges.${name}Hint';
  String get doneKey => switch (this) {
    PendingDecision.approve => 'pendingChanges.approved',
    PendingDecision.reject => 'pendingChanges.rejected',
    PendingDecision.cancel => 'pendingChanges.cancelled',
  };
}
