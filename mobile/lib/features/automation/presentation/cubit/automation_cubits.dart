import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';

/// The workflow list. Read-only: the phone shows what a workflow is and what it has done.
class WorkflowsCubit extends ResourceCubit<List<PayloadDto>> {
  WorkflowsCubit(AutomationRepository repo) : super(repo.workflows);
}

/// What the runs list needs at once: the runs and the workflows their names come from. A run whose
/// workflow is gone still shows, under the sentence that says the workflow is no longer there.
class RunsData {
  const RunsData(this.runs, this.workflows);
  final List<PayloadDto> runs;
  final Map<String, PayloadDto> workflows;

  PayloadDto? workflowOf(PayloadDto run) =>
      workflows[run.stringOr('workflowId')];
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
    return RunsData(runs, {for (final w in workflows) w.stringOr('id'): w});
  }

  Future<void> filter(String value) async {
    status = value;
    retarget(() => _load(_repo, status));
    await reload();
  }
}

/// One run, with everything the record holds: the event, the steps, what each sent and got back.
class RunDetailCubit extends ResourceCubit<PayloadDto> {
  RunDetailCubit(AutomationRepository repo, this.id)
    : super(() => repo.run(id));
  final String id;
}
