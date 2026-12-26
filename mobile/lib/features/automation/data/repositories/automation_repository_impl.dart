import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';

class AutomationRepositoryImpl implements AutomationRepository {
  const AutomationRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<JsonMap>> workflows() async =>
      (await _api.getMap(ApiPaths.automationWorkflows)).list('items');

  @override
  Future<List<JsonMap>> runs({String? status, String? workflowId}) async =>
      (await _api.getMap(
        ApiPaths.automationRuns(status: status, workflowId: workflowId),
      )).list('items');

  @override
  Future<JsonMap> run(String id) => _api.getMap(ApiPaths.automationRun(id));
}
