import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class HomeRepositoryImpl implements HomeRepository {
  HomeRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  String? get activeSite => _api.activeSite;

  @override
  set activeSite(String? siteId) => _api.activeSite = siteId;

  /// A count endpoint that answers without a total is a failed load, not
  /// a zero: throwing puts home in its retry state.
  Future<int> _total(String path) async {
    final total = (await _api.getDto(path)).integer('total');
    if (total == null) {
      throw FormatException('Count response for $path has no total.');
    }
    return total;
  }

  @override
  Future<HomeSummary> summary({
    required bool approver,
    required bool dashboards,
  }) async {
    final dash = dashboards
        ? await _api.getDto(ApiPaths.dashboardSummary)
        : null;
    final recent = (await _api.getDto(ApiPaths.recentMine)).list('items');
    return HomeSummary(
      awaiting: approver ? await _total(ApiPaths.inboxCount) : null,
      review: await _total(ApiPaths.mineCount('IN_REVIEW')),
      returned: await _total(ApiPaths.mineCount('RETURNED')),
      dashboard: dash == null ? null : HomeDashboardData.fromPayload(dash),
      recent: [for (final row in recent) RecentDocumentRow.fromPayload(row)],
    );
  }
}
