import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/tracking/domain/repositories/tracking_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class TrackingRepositoryImpl implements TrackingRepository {
  const TrackingRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<PayloadDto>> stuck({required int hours, String? siteId}) async =>
      (await _api.getDto(ApiPaths.trackingStuck(hours, siteId))).list('items');

  @override
  Future<List<PayloadDto>> workload({String? siteId}) async =>
      (await _api.getDto(ApiPaths.trackingWorkload(siteId))).list('holders');
}
