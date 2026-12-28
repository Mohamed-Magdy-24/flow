import 'package:flow_mobile/features/tracking/domain/entities/tracking_rows.dart';

/// Paper tracking: documents that stopped moving and who holds how many. The server scopes both to the account's factories.
abstract interface class TrackingRepository {
  Future<List<StuckPaperRow>> stuck({required int hours, String? siteId});
  Future<List<HolderWorkloadRow>> workload({String? siteId});
}
