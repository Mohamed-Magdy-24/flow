import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_run_detail.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow_draft.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';

/// The workflow list and which row an action is running on, so that row's
/// buttons wait the way the web's pending buttons do.
class WorkflowsData {
  const WorkflowsData(this.workflows, {this.busyId});

  final List<AutomationWorkflow> workflows;

  /// The workflow publish/pause/resume/archive is running on, if any.
  final String? busyId;

  WorkflowsData busy(String? id) => WorkflowsData(workflows, busyId: id);
}

/// The workflows, with the web page's actions: create and edit through the
/// form sheet, publish a draft, pause a live one, resume a paused one and
/// archive. Each action reloads the list, like the web invalidating its
/// query; a refusal is thrown for the screen to say in the server's words.
class WorkflowsCubit extends ResourceCubit<WorkflowsData> {
  WorkflowsCubit(AutomationRepository repo)
    : _repo = repo,
      super(() async => WorkflowsData(await repo.workflows()));

  final AutomationRepository _repo;

  Future<AutomationFormOptions> formOptions() => _repo.formOptions();

  Future<void> create(AutomationWorkflowDraft draft) => _repo.create(draft);

  Future<void> update(String id, AutomationWorkflowDraft draft) =>
      _repo.update(id, draft);

  Future<void> publish(String id) => _act(id, () => _repo.publish(id));

  Future<void> pause(String id) => _act(id, () => _repo.pause(id));

  Future<void> resume(String id) => _act(id, () => _repo.resume(id));

  Future<void> archive(String id) => _act(id, () => _repo.archive(id));

  Future<void> _act(String id, Future<void> Function() action) async {
    final current = state;
    if (current is ResourceLoaded<WorkflowsData>) {
      emit(ResourceLoaded(current.data.busy(id)));
    }
    try {
      await action();
    } catch (_) {
      if (!isClosed && current is ResourceLoaded<WorkflowsData>) {
        emit(ResourceLoaded(current.data.busy(null)));
      }
      rethrow;
    }
    await reload();
  }
}

/// What the runs list needs at once: the runs and the workflows their names come from. A run whose
/// workflow is gone still shows, under the sentence that says the workflow is no longer there.
class RunsData {
  const RunsData(this.runs, this.workflows);
  final List<AutomationRun> runs;
  final Map<String, AutomationWorkflow> workflows;

  AutomationWorkflow? workflowOf(AutomationRun run) =>
      workflows[run.workflowId];
}

/// The runs, and the status filter the web puts above them.
class RunsCubit extends ResourceCubit<RunsData> {
  RunsCubit(AutomationRepository repo)
    : _repo = repo,
      super(() => _load(repo, ''));
  final AutomationRepository _repo;

  /// Empty means every status, which is the web's "any status".
  String status = '';

  static Future<RunsData> _load(
    AutomationRepository repo,
    String status,
  ) async {
    final workflows = await repo.workflows();
    final runs = await repo.runs(status: status);
    return RunsData(runs, {for (final w in workflows) w.id: w});
  }

  Future<void> filter(String value) async {
    status = value;
    retarget(() => _load(_repo, status));
    await reload();
  }
}

/// One run in full, and which of its actions is running: `cancel`, or the
/// id of the step being replayed.
class RunDetailData {
  const RunDetailData(this.detail, {this.busyKey});

  final AutomationRunDetail detail;
  final String? busyKey;

  RunDetailData busy(String? key) => RunDetailData(detail, busyKey: key);
}

/// One run, with everything the record holds and the web's two actions on
/// it: cancel while it is live, replay a dead or failed step.
class RunDetailCubit extends ResourceCubit<RunDetailData> {
  RunDetailCubit(AutomationRepository repo, this.id)
    : _repo = repo,
      super(() async => RunDetailData(await repo.run(id)));

  final AutomationRepository _repo;
  final String id;

  Future<void> cancel() => _act('cancel', () => _repo.cancelRun(id));

  Future<void> replay(String stepId) =>
      _act(stepId, () => _repo.replayStep(stepId));

  Future<void> _act(String key, Future<void> Function() action) async {
    final current = state;
    if (current is ResourceLoaded<RunDetailData>) {
      emit(ResourceLoaded(current.data.busy(key)));
    }
    try {
      await action();
    } catch (_) {
      if (!isClosed && current is ResourceLoaded<RunDetailData>) {
        emit(ResourceLoaded(current.data.busy(null)));
      }
      rethrow;
    }
    await reload();
  }
}
