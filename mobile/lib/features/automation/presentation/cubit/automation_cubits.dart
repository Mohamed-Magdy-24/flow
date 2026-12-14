import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';

/// The workflow list. Read-only: the phone shows what a workflow is and what it has done.
class WorkflowsCubit extends ResourceCubit<List<JsonMap>> {
  WorkflowsCubit(AutomationRepository repo) : super(repo.workflows);
}

/// What the runs list needs at once: the runs and the workflows their names come from. A run whose
/// workflow is gone still shows, under the sentence that says the workflow is no longer there.
class RunsData {
  const RunsData(this.runs, this.workflows);
  final List<JsonMap> runs;
  final Map<String, JsonMap> workflows;

  JsonMap? workflowOf(JsonMap run) => workflows['${run['workflowId']}'];
}

/// The runs, and the status filter the web puts above them.
class RunsCubit extends Cubit<ResourceState<RunsData>> {
  RunsCubit(this._repo) : super(const ResourceLoading()) {
    reload();
  }
  final AutomationRepository _repo;

  /// Empty means every status, which is the web's "any status".
  String status = '';

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final workflows = await _repo.workflows();
      final runs = await _repo.runs(status: status);
      if (!isClosed) {
        emit(ResourceLoaded(RunsData(runs, {for (final w in workflows) '${w['id']}': w})));
      }
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> filter(String value) async {
    status = value;
    await reload();
  }
}

/// One run, with everything the record holds: the event, the steps, what each sent and got back.
class RunDetailCubit extends ResourceCubit<JsonMap> {
  RunDetailCubit(AutomationRepository repo, this.id) : super(() => repo.run(id));
  final String id;
}
