import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';

class AutomationRepositoryImpl implements AutomationRepository {
  const AutomationRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<PayloadDto>> workflows() async =>
      (await _api.getDto(ApiPaths.automationWorkflows)).list('items');

  @override
  Future<List<PayloadDto>> runs({String? status, String? workflowId}) async =>
      (await _api.getDto(
        ApiPaths.automationRuns(status: status, workflowId: workflowId),
      )).list('items');

  @override
  Future<PayloadDto> run(String id) => _api.getDto(ApiPaths.automationRun(id));
}
