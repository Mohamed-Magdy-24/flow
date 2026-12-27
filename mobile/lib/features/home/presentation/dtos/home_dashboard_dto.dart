import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// One stage row of the stage-mix card, display-ready.
class HomeStageDto {
  const HomeStageDto({
    required this.label,
    required this.countLabel,
    required this.fraction,
  });

  final String label;
  final String countLabel;

  /// Share of the busiest stage, for the progress bar.
  final double fraction;
}

/// The dashboard numbers on home, parsed once from the payload.
///
/// Every field is nullable or empty when the server left the underlying
/// number out, so the widgets hide that piece instead of printing an
/// invented value or crashing on a missing key.
class HomeDashboardDto {
  const HomeDashboardDto({
    required this.thisMonthSubmittedLabel,
    required this.thisMonthApprovedLabel,
    required this.deltaLabel,
    required this.pendingNowLabel,
    required this.returnedRateLabel,
    required this.stageMixSubtitle,
    required this.stages,
    required this.cleanRateLabel,
    required this.chartSubmitted,
    required this.chartApproved,
  });

  factory HomeDashboardDto.fromPayload(PayloadDto dashboard, Strings t) {
    final months = dashboard.list('byMonth');
    final thisMonth = months.isEmpty ? null : months.last;
    final rate = dashboard.dto('returnedRate');
    final submitted = rate.number('submitted');
    final returned = rate.number('returned');
    final returnedPercent = _percent(returned, submitted);
    final stages = _stages(dashboard.list('pendingByStage'), t);
    final pendingTotal = stages.fold<int>(0, (sum, s) => sum + s.count);
    final chartMonths = <({double submitted, double approved})>[
      for (final month in months)
        if (month.number('submitted') case final num submitted)
          if (month.number('approved') case final num approved)
            (submitted: submitted.toDouble(), approved: approved.toDouble()),
    ];
    // A line needs a history to draw. One month of data, or a run of empty
    // months, is a straight diagonal that means nothing, so no series.
    final activeMonths = chartMonths
        .where((month) => month.submitted > 0)
        .length;
    final showChart = activeMonths > 1;
    return HomeDashboardDto(
      thisMonthSubmittedLabel: _label(thisMonth?.number('submitted')),
      thisMonthApprovedLabel: _label(thisMonth?.number('approved')),
      deltaLabel: _deltaLabel(months, t),
      pendingNowLabel: '$pendingTotal',
      returnedRateLabel: _label(returnedPercent, suffix: '%'),
      stageMixSubtitle: t('home.stageMixSub')
          .replaceAll('{total}', '$pendingTotal'),
      stages: [for (final stage in stages) stage.dto],
      cleanRateLabel: _cleanRateLabel(submitted, returnedPercent, t),
      chartSubmitted: showChart
          ? [for (final month in chartMonths) month.submitted]
          : const [],
      chartApproved: showChart
          ? [for (final month in chartMonths) month.approved]
          : const [],
    );
  }

  final String? thisMonthSubmittedLabel;
  final String? thisMonthApprovedLabel;
  final String? deltaLabel;
  final String pendingNowLabel;
  final String? returnedRateLabel;
  final String stageMixSubtitle;
  final List<HomeStageDto> stages;
  final String? cleanRateLabel;

  /// Monthly series for the throughput line; empty when there is no
  /// history worth drawing (see the hero card).
  final List<double> chartSubmitted;
  final List<double> chartApproved;

  bool get showChart => chartSubmitted.isNotEmpty;

  static String? _label(num? value, {String suffix = ''}) =>
      value == null ? null : '$value$suffix';

  static String? _cleanRateLabel(
    num? submitted,
    int? returnedPercent,
    Strings t,
  ) {
    if (submitted == null || submitted <= 0 || returnedPercent == null) {
      return null;
    }
    return t('home.cleanRate').replaceAll('{pct}', '${100 - returnedPercent}');
  }

  static int? _percent(num? part, num? whole) {
    if (part == null || whole == null || whole <= 0) return null;
    return (part / whole * 100).round();
  }

  /// Change in submitted documents against the month before, in percent.
  /// Null when there is nothing to compare.
  static String? _deltaLabel(List<PayloadDto> months, Strings t) {
    if (months.length < 2) return null;
    final previous = months[months.length - 2].number('submitted');
    final current = months.last.number('submitted');
    if (previous == null || current == null || previous <= 0) return null;
    final delta = ((current - previous) / previous * 100).round();
    return '${delta >= 0 ? '+' : '-'}${delta.abs()}% ${t('home.vsLastMonth')}';
  }

  static List<({HomeStageDto dto, int count})> _stages(
    List<PayloadDto> pending,
    Strings t,
  ) {
    // A stage row needs its step, role and count; a row missing any of
    // them is hidden rather than printed with invented values.
    final rows =
        <({Object? stepNo, String roleCode, num count, Object? countValue})>[
          for (final stage in pending)
            if (stage.number('count') case final num count)
              if (_text(stage.string('roleCode')) case final String roleCode)
                if (stage.value('stepNo') != null)
                  (
                    stepNo: stage.value('stepNo'),
                    roleCode: roleCode,
                    count: count,
                    countValue: stage.value('count'),
                  ),
        ];
    final maxCount = rows.fold<int>(1, (max, row) {
      final count = row.count.toInt();
      return count > max ? count : max;
    });
    return [
      for (final row in rows)
        (
          dto: HomeStageDto(
            label: _stageLabel(row.stepNo, row.roleCode, t),
            countLabel: '${row.countValue}',
            fraction: row.count / maxCount,
          ),
          count: row.count.toInt(),
        ),
    ];
  }

  static String _stageLabel(Object? stepNo, String roleCode, Strings t) {
    final roleKey = 'roles.$roleCode';
    final role = t(roleKey) == roleKey ? Strings.iso(roleCode) : t(roleKey);
    final step = t('home.stage').replaceAll('{n}', '$stepNo');
    return '$step  ·  $role';
  }

  /// The value as printed, or null when it is missing or blank.
  static String? _text(String? value) =>
      value == null || value.trim().isEmpty ? null : value;
}
