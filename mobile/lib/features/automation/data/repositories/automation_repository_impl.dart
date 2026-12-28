import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_canvas_options.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_run_detail.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow_draft.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';

class AutomationRepositoryImpl implements AutomationRepository {
  const AutomationRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<AutomationWorkflow>> workflows() async => [
    for (final workflow in (await _api.getDto(
      ApiPaths.automationWorkflows,
    )).list('items'))
      AutomationWorkflow.fromPayload(workflow),
  ];

  @override
  Future<AutomationWorkflowDetail> workflowDetail(String id) async =>
      AutomationWorkflowDetail.fromPayload(
        await _api.getDto(ApiPaths.automationWorkflow(id)),
      );

  @override
  Future<List<AutomationRun>> runs({
    String? status,
    String? workflowId,
  }) async => [
    for (final run in (await _api.getDto(
      ApiPaths.automationRuns(status: status, workflowId: workflowId),
    )).list('items'))
      AutomationRun.fromPayload(run),
  ];

  @override
  Future<AutomationRunDetail> run(String id) async =>
      AutomationRunDetail.fromPayload(
        await _api.getDto(ApiPaths.automationRun(id)),
      );

  @override
  Future<AutomationFormOptions> formOptions() async {
    final users = await _api.getDto(ApiPaths.users);
    final sites = await _api.getDto(ApiPaths.sites);
    return AutomationFormOptions(
      people: [
        for (final user in users.list('items'))
          AutomationPerson.fromPayload(user),
      ],
      sites: [
        for (final site in sites.list('items'))
          AutomationSite.fromPayload(site),
      ],
    );
  }

  @override
  Future<void> create(AutomationWorkflowDraft draft) async {
    await _api.postDto(ApiPaths.automationWorkflows, draft.toPayload());
  }

  @override
  Future<void> update(String id, AutomationWorkflowDraft draft) =>
      _api.patch(ApiPaths.automationWorkflow(id), draft.toPayload());

  @override
  Future<void> publish(String id) async {
    await _api.postDto(ApiPaths.automationWorkflowPublish(id), const {});
  }

  @override
  Future<AutomationDefinitionSave> saveDefinition(
    String id,
    AutomationDefinition definition,
  ) async => AutomationDefinitionSave.fromPayload(
    await _api.putDto(ApiPaths.automationWorkflowDefinition(id), {
      'definition': definition.toPayload(),
    }),
  );

  @override
  Future<void> publishVersion(String id, String versionId) async {
    await _api.postDto(ApiPaths.automationWorkflowPublish(id), {
      'versionId': versionId,
    });
  }

  @override
  Future<AutomationCanvasOptions> canvasOptions() async {
    final directory = await _api.getDto(ApiPaths.directory);
    final types = await _api.getDto(ApiPaths.documentTypes);
    final me = await _api.getDto(ApiPaths.me);
    return AutomationCanvasOptions(
      people: [
        for (final person in directory.list('items'))
          AutomationPerson.fromPayload(person),
      ],
      types: [
        for (final type in types.list('items'))
          AutomationPaperType.fromPayload(type),
      ],
      roles: me.dto('catalog').strings('roles'),
      meId: me.stringOr('id'),
      meName: me.stringOr('fullName'),
    );
  }

  @override
  Future<void> pause(String id) =>
      _api.post(ApiPaths.automationWorkflowPause(id), const {});

  @override
  Future<void> resume(String id) =>
      _api.post(ApiPaths.automationWorkflowResume(id), const {});

  @override
  Future<void> archive(String id) =>
      _api.delete(ApiPaths.automationWorkflow(id));

  @override
  Future<void> cancelRun(String id) =>
      _api.post(ApiPaths.automationRunCancel(id), const {});

  @override
  Future<void> replayStep(String id) =>
      _api.post(ApiPaths.automationStepReplay(id), const {});
}
