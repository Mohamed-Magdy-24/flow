import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_canvas_options.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_run_detail.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_step.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow_draft.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';

/// Shared run/step/workflow fixtures for the automation tests: one
/// succeeded step on a finished run, and a repository that records the
/// management calls instead of reaching a server.
PayloadDto automationStepPayload({
  String status = 'succeeded',
  PayloadDto? request,
  List<String> dropped = const [],
  String? reasonCode,
  bool raisedPaper = false,
}) => PayloadDto({
  'id': 's1',
  'nodeId': 'n1',
  'nodeKind': 'action',
  'seq': 2,
  'status': status,
  'attempt': 1,
  'reasonCode': reasonCode,
  'attempts': [
    {
      'attemptNo': 1,
      'request': request,
      'responseStatus': 200,
      'responseBody': '{"ok":true}',
      'droppedFields': dropped,
    },
  ],
  if (raisedPaper) 'output': {'paperId': 'p1'},
});

AutomationStep automationStep({
  String status = 'succeeded',
  PayloadDto? request,
  List<String> dropped = const [],
  String? reasonCode,
  bool raisedPaper = false,
}) => AutomationStep.fromPayload(
  automationStepPayload(
    status: status,
    request: request,
    dropped: dropped,
    reasonCode: reasonCode,
    raisedPaper: raisedPaper,
  ),
);

AutomationRunDetail automationRunDetail({
  String status = 'succeeded',
  List<PayloadDto>? steps,
  String? reason,
}) => AutomationRunDetail.fromPayload(
  PayloadDto({
    'run': {
      'id': 'r1',
      'status': status,
      'reasonCode': reason,
      'startedAt': '2026-12-14T07:00:00Z',
      'finishedAt': '2026-12-14T07:00:04Z',
    },
    'workflow': {
      'nameEn': 'Escalate late papers',
      'nameAr': 'تصعيد الأوراق المتأخرة',
    },
    'version': {
      'versionNo': 3,
      'definition': {
        'nodes': [
          {
            'id': 'n1',
            'kind': 'action',
            'labelEn': 'Call the supplier',
            'labelAr': 'الاتصال بالمورد',
          },
        ],
      },
    },
    'steps': steps ?? [automationStepPayload()],
  }),
);

AutomationWorkflow automationWorkflow(String status) => AutomationWorkflow(
  id: 'w1',
  nameAr: 'مسار',
  nameEn: 'Flow',
  status: status,
  versionNo: null,
  triggerType: null,
  failed24h: 0,
  deadSteps: 0,
  ownerUserId: 'u1',
  actingUserId: 'u2',
);

class FakeAutomationRepository implements AutomationRepository {
  FakeAutomationRepository(this._workflows);

  final List<AutomationWorkflow> _workflows;
  final List<String> calls = [];

  @override
  Future<List<AutomationWorkflow>> workflows() async => _workflows;

  @override
  Future<AutomationWorkflowDetail> workflowDetail(String id) =>
      throw UnimplementedError();

  @override
  Future<List<AutomationRun>> runs({
    String? status,
    String? workflowId,
  }) async => const [];

  @override
  Future<AutomationRunDetail> run(String id) => throw UnimplementedError();

  @override
  Future<AutomationFormOptions> formOptions() async =>
      const AutomationFormOptions(people: [], sites: []);

  @override
  Future<void> create(AutomationWorkflowDraft draft) async =>
      calls.add('create');

  @override
  Future<void> update(String id, AutomationWorkflowDraft draft) async =>
      calls.add('update:$id');

  @override
  Future<void> publish(String id) async => calls.add('publish:$id');

  @override
  Future<void> pause(String id) async => calls.add('pause:$id');

  @override
  Future<void> resume(String id) async => calls.add('resume:$id');

  @override
  Future<void> archive(String id) async => calls.add('archive:$id');

  @override
  Future<void> cancelRun(String id) async => calls.add('cancel:$id');

  @override
  Future<AutomationDefinitionSave> saveDefinition(
    String id,
    AutomationDefinition definition,
  ) async => const AutomationDefinitionSave(
    versionId: 'v9',
    versionNo: '9',
    issues: [],
  );

  @override
  Future<void> publishVersion(String id, String versionId) async {}

  @override
  Future<AutomationCanvasOptions> canvasOptions() async =>
      AutomationCanvasOptions.empty;

  @override
  Future<void> replayStep(String id) async => calls.add('replay:$id');
}
