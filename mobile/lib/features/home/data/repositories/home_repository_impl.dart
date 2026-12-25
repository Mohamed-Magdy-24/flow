import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/home/data/dtos/home_summary_dto.dart';

class HomeRepositoryImpl implements HomeRepository {
  HomeRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  String? get activeSite => _api.activeSite;

  @override
  set activeSite(String? siteId) => _api.activeSite = siteId;

  Future<int> _total(String path) async =>
      ((await _api.getMap(path))['total'] as num).toInt();

  @override
  Future<HomeSummary> summary({
    required bool approver,
    required bool dashboards,
  }) async {
    final dash = dashboards
        ? await _api.getMap(ApiPaths.dashboardSummary)
        : null;
    final recent = (await _api.getMap(ApiPaths.recentMine)).list('items');
    return HomeSummaryDto(
      awaiting: approver ? await _total(ApiPaths.inboxCount) : 0,
      review: await _total(ApiPaths.mineCount('IN_REVIEW')),
      returned: await _total(ApiPaths.mineCount('RETURNED')),
      dashboard: dash,
      recent: recent,
    ).toEntity();
  }
}
