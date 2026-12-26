import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';

abstract interface class HomeRepository {
  /// [approver] adds the approval queue count; [dashboards] adds the dashboard numbers. The server still decides what each account sees.
  Future<HomeSummary> summary({
    required bool approver,
    required bool dashboards,
  });

  /// The factory the lists are filtered to, or null for all of them.
  String? get activeSite;
  set activeSite(String? siteId);
}
