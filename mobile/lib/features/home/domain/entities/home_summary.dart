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
  final PayloadDto? dashboard;
  final List<PayloadDto> recent;

  List<PayloadDto> get byMonth => dashboard.listOf('byMonth');
  List<PayloadDto> get pendingByStage => dashboard.listOf('pendingByStage');
  int? get submitted =>
      (PayloadDto.fromDynamic(dashboard?['returnedRate'])['submitted'] as num?)
          ?.toInt();
  int? get returnedPercent {
    final submitted = this.submitted;
    if (submitted == null || submitted <= 0) return null;
    final rate = PayloadDto.fromDynamic(dashboard!['returnedRate']);
    return ((rate.number('returned')!) / submitted * 100).round();
  }

  PayloadDto? get thisMonth => byMonth.isEmpty ? null : byMonth.last;

  /// Change in submitted documents against the month before, in percent. Null when there is nothing to compare.
  int? get monthDelta {
    if (byMonth.length < 2) return null;
    final last = byMonth[byMonth.length - 2]['submitted'] as num;
    final now = byMonth.last.number('submitted')!;
    return last > 0 ? ((now - last) / last * 100).round() : null;
  }

  int get pendingTotal =>
      pendingByStage.fold<int>(0, (a, s) => a + (s.number('count')!).toInt());
  int get maxPending => pendingByStage.fold<int>(
    1,
    (a, s) => (s.number('count')!).toInt() > a ? (s.number('count')!).toInt() : a,
  );
}

extension on PayloadDto? {
  List<PayloadDto> listOf(String key) =>
      ((this?[key] as List<dynamic>?) ?? const [])
          .map(PayloadDto.fromDynamic)
          .toList();
}
