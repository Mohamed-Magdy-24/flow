import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';

class InsightRepositoryImpl implements InsightRepository {
  const InsightRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<JsonMap>> budgets(int year) async =>
      (await _api.getMap(ApiPaths.budgets(year))).list('items');

  @override
  Future<JsonMap> summary() => _api.getMap(ApiPaths.dashboardSummary);
}
