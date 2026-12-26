import 'package:flow_mobile/core/utils/json.dart';

/// Paper tracking: documents that stopped moving and who holds how many. The server scopes both to the account's factories.
abstract interface class TrackingRepository {
  Future<List<PayloadDto>> stuck({required int hours, String? siteId});
  Future<List<PayloadDto>> workload({String? siteId});
}
