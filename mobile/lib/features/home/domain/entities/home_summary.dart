import 'package:flow_mobile/core/utils/json.dart';

/// What the home page shows: the account's counts, the dashboard numbers it may see and its recent documents.
class HomeSummary {
  const HomeSummary({
    required this.awaiting,
    required this.review,
    required this.returned,
    required this.dashboard,
    required this.recent,
  });
  final int awaiting, review, returned;
  final JsonMap? dashboard;
  final List<JsonMap> recent;

  List<JsonMap> get byMonth => dashboard.listOf('byMonth');
  List<JsonMap> get pendingByStage => dashboard.listOf('pendingByStage');
  int? get submitted =>
      ((dashboard?['returnedRate'] as Map<String, dynamic>?)?['submitted']
              as num?)
          ?.toInt();
  int? get returnedPercent {
    final submitted = this.submitted;
    if (submitted == null || submitted <= 0) return null;
    final rate = dashboard!['returnedRate'] as Map<String, dynamic>;
    return ((rate['returned'] as num) / submitted * 100).round();
  }

  JsonMap? get thisMonth => byMonth.isEmpty ? null : byMonth.last;

  /// Change in submitted documents against the month before, in percent. Null when there is nothing to compare.
  int? get monthDelta {
    if (byMonth.length < 2) return null;
    final last = byMonth[byMonth.length - 2]['submitted'] as num;
    final now = byMonth.last['submitted'] as num;
    return last > 0 ? ((now - last) / last * 100).round() : null;
  }

  int get pendingTotal =>
      pendingByStage.fold<int>(0, (a, s) => a + (s['count'] as num).toInt());
  int get maxPending => pendingByStage.fold<int>(
    1,
    (a, s) => (s['count'] as num).toInt() > a ? (s['count'] as num).toInt() : a,
  );
}

extension on JsonMap? {
  List<JsonMap> listOf(String key) =>
      ((this?[key] as List<dynamic>?) ?? const []).cast<JsonMap>();
}
