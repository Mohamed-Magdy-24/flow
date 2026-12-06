import '../../core/api_paths.dart';
import '../../domain/entities/home_summary.dart';
import '../../domain/json.dart';
import '../../domain/repositories/home_repository.dart';
import '../api_client.dart';

class HomeRepositoryImpl implements HomeRepository {
  HomeRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  String? get activeSite => _api.activeSite;

  @override
  set activeSite(String? siteId) => _api.activeSite = siteId;

  Future<int> _total(String path) async {
    try {
      return ((await _api.getMap(path))['total'] as num?)?.toInt() ?? 0;
    } catch (_) {
      return 0;
    }
  }

  @override
  Future<HomeSummary> summary({required bool approver, required bool dashboards}) async {
    JsonMap? dash;
    if (dashboards) {
      try {
        dash = await _api.getMap(ApiPaths.dashboardSummary);
      } catch (_) {}
    }
    List<JsonMap> recent = const [];
    try {
      recent = (await _api.getMap(ApiPaths.recentMine)).list('items');
    } catch (_) {}
    return HomeSummary(
      awaiting: approver ? await _total(ApiPaths.inboxCount) : 0,
      review: await _total(ApiPaths.mineCount('IN_REVIEW')),
      returned: await _total(ApiPaths.mineCount('RETURNED')),
      dashboard: dash,
      recent: recent,
    );
  }
}
