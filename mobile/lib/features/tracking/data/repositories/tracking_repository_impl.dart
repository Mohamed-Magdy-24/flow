import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/tracking/domain/entities/tracking_rows.dart';
import 'package:flow_mobile/features/tracking/domain/repositories/tracking_repository.dart';

class TrackingRepositoryImpl implements TrackingRepository {
  const TrackingRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<StuckPaperRow>> stuck({
    required int hours,
    String? siteId,
  }) async => [
    for (final row in (await _api.getDto(
      ApiPaths.trackingStuck(hours, siteId),
    )).list('items'))
      StuckPaperRow.fromPayload(row),
  ];

  @override
  Future<List<HolderWorkloadRow>> workload({String? siteId}) async => [
    for (final row in (await _api.getDto(
      ApiPaths.trackingWorkload(siteId),
    )).list('holders'))
      HolderWorkloadRow.fromPayload(row),
  ];
}
