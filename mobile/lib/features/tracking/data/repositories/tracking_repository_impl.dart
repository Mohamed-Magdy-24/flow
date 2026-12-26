import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/tracking/domain/repositories/tracking_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class TrackingRepositoryImpl implements TrackingRepository {
  const TrackingRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<JsonMap>> stuck({required int hours, String? siteId}) async =>
      (await _api.getMap(ApiPaths.trackingStuck(hours, siteId))).list('items');

  @override
  Future<List<JsonMap>> workload({String? siteId}) async =>
      (await _api.getMap(ApiPaths.trackingWorkload(siteId))).list('holders');
}
