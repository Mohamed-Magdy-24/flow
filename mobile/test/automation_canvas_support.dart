import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_canvas_options.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_run_detail.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow_draft.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';

PayloadDto canvasDetailPayload({bool draft = true}) => PayloadDto({
  'id': 'w1',
  'nameEn': 'Escalate big papers',
  'nameAr': 'تصعيد الأوراق الكبيرة',
  'status': 'live',
  'current': {
    'id': 'v2',
    'versionNo': 2,
    'definition': {
      'version': 1,
      'nodes': [
        {
          'id': 'old',
          'kind': 'end',
          'labelEn': 'Old end',
          'labelAr': 'نهاية قديمة',
          'x': 0,
          'y': 0,
          'config': <String, Object?>{},
        },
      ],
      'edges': <Object?>[],
    },
  },
  if (draft)
    'draft': {
      'id': 'v3',
      'versionNo': 3,
      'definition': {
        'version': 1,
        'nodes': [
          {
            'id': 't',
            'kind': 'trigger',
            'labelEn': 'Submitted',
            'labelAr': 'أُرسلت',
            'x': 100,
            'y': 50,
            'config': {'type': 'paper_submitted'},
          },
          {
            'id': 'c',
            'kind': 'condition',
            'labelEn': 'Big?',
            'labelAr': 'كبيرة؟',
            'x': 400,
            'y': 50,
            'config': {
              'condition': {
                'field': 'paper.amount',
                'cmp': 'gt',
                'value': '5000',
              },
            },
          },
          {
            'id': 'a',
            'kind': 'action',
            'labelEn': 'Notify owner',
            'labelAr': 'تبليغ المسؤول',
            'x': 700,
            'y': 0,
            'config': {'action': 'notify', 'audience': 'owner'},
          },
          {
            'id': 'e',
            'kind': 'end',
            'labelEn': 'Done',
            'labelAr': 'انتهى',
            'x': 700,
            'y': 160,
            'config': <String, Object?>{},
          },
        ],
        'edges': [
          {'from': 't', 'to': 'c', 'when': null},
          {'from': 'c', 'to': 'a', 'when': 'true'},
          {'from': 'c', 'to': 'e', 'when': 'false'},
          {'from': 'a', 'to': 'e', 'when': null},
        ],
      },
    },
});

class FakeCanvasRepo implements AutomationRepository {
  FakeCanvasRepo(this._detail);

  final AutomationWorkflowDetail _detail;

  @override
  Future<AutomationWorkflowDetail> workflowDetail(String id) async => _detail;

  @override
  Future<List<AutomationWorkflow>> workflows() async => const [];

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
  Future<void> create(AutomationWorkflowDraft draft) async {}

  @override
  Future<void> update(String id, AutomationWorkflowDraft draft) async {}

  @override
  Future<void> publish(String id) async {}

  @override
  Future<void> pause(String id) async {}

  @override
  Future<void> resume(String id) async {}

  @override
  Future<void> archive(String id) async {}

  @override
  Future<void> cancelRun(String id) async {}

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
  Future<void> replayStep(String id) async {}
}

/// A canvas repository that records what saving sent.
class RecordingCanvasRepo extends FakeCanvasRepo {
  RecordingCanvasRepo(super.detail);
  AutomationDefinition? saved;
  String? publishedVersionId;
  @override
  Future<AutomationDefinitionSave> saveDefinition(
    String id,
    AutomationDefinition definition,
  ) async {
    saved = definition;
    return const AutomationDefinitionSave(
      versionId: 'v9',
      versionNo: '9',
      issues: [],
    );
  }

  @override
  Future<void> publishVersion(String id, String versionId) async {
    publishedVersionId = versionId;
  }
}
