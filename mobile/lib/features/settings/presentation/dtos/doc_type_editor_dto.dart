import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';

/// The kind of one editable form field. [wire] is what the server stores;
/// the label is filed under `docadmin.type.<wire>`.
enum DocTypeFieldKind {
  text('text'),
  longText('longtext'),
  number('number'),
  date('date'),
  select('select');

  const DocTypeFieldKind(this.wire);

  final String wire;

  String get labelKey => 'docadmin.type.$wire';

  static DocTypeFieldKind fromWire(String? wire) => values.firstWhere(
    (kind) => kind.wire == wire,
    orElse: () => DocTypeFieldKind.text,
  );
}

/// What a stage does with the paper.
enum DocTypeStepAction {
  approve('approve', 'docadmin.approve'),
  receiveAndApprove('receive_and_approve', 'docadmin.receiveApprove');

  const DocTypeStepAction(this.wire, this.labelKey);

  final String wire;
  final String labelKey;

  static DocTypeStepAction fromWire(String? wire) => values.firstWhere(
    (action) => action.wire == wire,
    orElse: () => DocTypeStepAction.approve,
  );
}

/// Where a returned paper goes from a stage.
enum DocTypeStepReturn {
  creator('creator', 'docadmin.returnCreator'),
  accountsAdmin('accounts_admin', 'docadmin.returnAccountsAdmin');

  const DocTypeStepReturn(this.wire, this.labelKey);

  final String wire;
  final String labelKey;

  static DocTypeStepReturn fromWire(String? wire) => values.firstWhere(
    (target) => target.wire == wire,
    orElse: () => DocTypeStepReturn.creator,
  );
}

/// The state a finished paper rests in.
enum DocTypeTerminalState {
  approved('APPROVED', 'docadmin.terminalApproved'),
  atPurchasing('AT_PURCHASING', 'docadmin.terminalPurchasing');

  const DocTypeTerminalState(this.wire, this.labelKey);

  final String wire;
  final String labelKey;

  static DocTypeTerminalState fromWire(String? wire) => values.firstWhere(
    (state) => state.wire == wire,
    orElse: () => DocTypeTerminalState.approved,
  );
}

/// Whether a stage is held by a role or by one named person.
enum DocTypeStepHolder {
  role('role', 'docadmin.holderRole'),
  person('person', 'docadmin.holderPerson');

  const DocTypeStepHolder(this.wire, this.labelKey);

  final String wire;
  final String labelKey;

  static DocTypeStepHolder fromWire(String? wire) => values.firstWhere(
    (holder) => holder.wire == wire,
    orElse: () => DocTypeStepHolder.role,
  );
}

/// One approval stage being edited. A person holder clears the role; the
/// resolver the server stores is derived from the role, as on the web.
class DocTypeStepDraft {
  DocTypeStepDraft({
    this.roleCode,
    this.assigneeUserId,
    this.assigneeName,
    this.action = DocTypeStepAction.approve,
    this.returnTo = DocTypeStepReturn.creator,
    this.requiresSignature = false,
  });

  factory DocTypeStepDraft.fromPayload(SettingsPayload payload) =>
      DocTypeStepDraft(
        roleCode: payload.string('roleCode'),
        assigneeUserId: payload.string('assigneeUserId'),
        assigneeName: payload.string('assigneeName'),
        action: DocTypeStepAction.fromWire(payload.string('actionKind')),
        returnTo: DocTypeStepReturn.fromWire(payload.string('returnTo')),
        requiresSignature: payload.boolean('requiresSignature'),
      );

  String? roleCode;
  String? assigneeUserId;
  String? assigneeName;
  DocTypeStepAction action;
  DocTypeStepReturn returnTo;
  bool requiresSignature;

  DocTypeStepHolder get holder => assigneeUserId == null
      ? DocTypeStepHolder.role
      : DocTypeStepHolder.person;

  /// Department and factory managers resolve against the paper's creator;
  /// every other role, and a named person, is fixed.
  String get resolver {
    if (assigneeUserId != null) return 'fixed_role';
    return switch (roleCode) {
      'dept_manager' => 'creator_department_manager',
      'factory_manager' => 'creator_factory_manager',
      _ => 'fixed_role',
    };
  }

  /// Hands the stage to a role or to one named person. A person holder
  /// starts on the first person offered and clears the role; a role holder
  /// starts on the accounts manager, as the editor always has.
  void setHolder(DocTypeStepHolder next, List<DocTypePersonDto> people) {
    if (next == DocTypeStepHolder.person) {
      assigneeUserId = people.isEmpty ? null : people.first.id;
      assigneeName = people.isEmpty ? null : people.first.fullName;
      roleCode = null;
    } else {
      assigneeUserId = null;
      roleCode = 'accounts_manager';
    }
  }

  /// The people the holder dropdown offers, keeping a current assignee
  /// the people list no longer carries so the stage still reads as theirs.
  List<EditorOptionDto> personOptions(List<DocTypePersonDto> people) => [
    if (assigneeUserId != null &&
        !people.any((person) => person.id == assigneeUserId))
      EditorOptionDto(assigneeUserId!, assigneeName ?? assigneeUserId!),
    for (final person in people) EditorOptionDto(person.id, person.fullName),
  ];

  void setPerson(String userId, List<DocTypePersonDto> people) {
    assigneeUserId = userId;
    assigneeName = people
        .where((person) => person.id == userId)
        .map((person) => person.fullName)
        .firstOrNull;
  }

  Map<String, Object?> toPayload() => {
    'roleCode': assigneeUserId == null ? roleCode : null,
    'assigneeUserId': assigneeUserId,
    'resolver': resolver,
    'actionKind': action.wire,
    'returnTo': returnTo.wire,
    'requiresSignature': requiresSignature,
  };
}
