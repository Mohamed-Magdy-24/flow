import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/insight/domain/entities/dashboard_summary.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/department_dto.dart';

/// What the by-department chart measures (#34): the web pie's two
/// tabs, count of papers or their amount, over the same server rows.
enum DashboardMeasure { count, amount }

/// One bar of a dashboard chart (#34): its label, the figure printed
/// beside it, and its length as a share of the longest bar. A set whose
/// figures are all zero draws no fill rather than a full bar.
class DashboardBarDto {
  const DashboardBarDto({
    required this.label,
    required this.valueLabel,
    required this.fraction,
  });

  final String label;
  final String valueLabel;
  final double fraction;
}

/// The web dashboard's charts, display-ready for the phone (#34):
/// by department, pending and average approval by stage, submitted per
/// month and by document type. Same summary, same aggregations.
class DashboardChartsDto {
  const DashboardChartsDto({
    required this.measure,
    required this.departmentTotalLabel,
    required this.byDepartment,
    required this.pendingByStage,
    required this.avgByStage,
    required this.byMonth,
    required this.byType,
  });

  factory DashboardChartsDto.fromSummary(
    DashboardSummary summary,
    Strings strings, {
    DashboardMeasure measure = DashboardMeasure.count,
  }) {
    List<DashboardBarDto> bars(
      List<({String label, double value, String valueLabel})> rows,
    ) {
      final longest = rows.fold(0.0, (m, r) => r.value > m ? r.value : m);
      return [
        for (final row in rows)
          DashboardBarDto(
            label: row.label,
            valueLabel: row.valueLabel,
            fraction: longest <= 0 ? 0 : (row.value / longest).clamp(0, 1),
          ),
      ];
    }

    double amountOf(Object? value) =>
        (value is num ? value : num.tryParse('${value ?? ''}'))?.toDouble() ??
        0;
    return DashboardChartsDto(
      measure: measure,
      // The web pie's centre figure: the amount total, shown only
      // while the amount measure is picked.
      departmentTotalLabel: measure == DashboardMeasure.amount
          ? insightMoney(
              summary.byDepartment.fold<double>(
                0,
                (sum, row) => sum + amountOf(row.amount),
              ),
              'EGP',
            )
          : null,
      byDepartment: bars([
        for (final row in summary.byDepartment)
          (
            label: insightName(strings, row.name),
            value: measure == DashboardMeasure.count
                ? (row.count ?? 0).toDouble()
                : amountOf(row.amount),
            valueLabel: measure == DashboardMeasure.count
                ? '${row.count ?? 0}'
                : insightMoney(row.amount, 'EGP'),
          ),
      ]),
      pendingByStage: bars([
        for (final row in summary.pendingByStage)
          (
            label: dashboardStageName(strings, row),
            value: row.count.toDouble(),
            valueLabel: '${row.count}',
          ),
      ]),
      avgByStage: bars([
        for (final row in summary.avgApprovalByStage)
          (
            label: dashboardStageName(strings, row),
            value: row.avgHours ?? 0,
            valueLabel: dashboardHours(strings, row.avgHours),
          ),
      ]),
      byMonth: bars([
        for (final row in summary.monthTotals)
          (
            label: row.month,
            value: row.count.toDouble(),
            valueLabel: '${row.count}',
          ),
      ]),
      byType: bars([
        for (final row in summary.typeTotals)
          (
            label: row.typeCode,
            value: row.count.toDouble(),
            valueLabel: '${row.count}',
          ),
      ]),
    );
  }

  final DashboardMeasure measure;

  /// Amount total across departments; null on the count measure.
  final String? departmentTotalLabel;
  final List<DashboardBarDto> byDepartment;
  final List<DashboardBarDto> pendingByStage;
  final List<DashboardBarDto> avgByStage;
  final List<DashboardBarDto> byMonth;
  final List<DashboardBarDto> byType;

  bool get isEmpty =>
      byDepartment.isEmpty &&
      pendingByStage.isEmpty &&
      avgByStage.isEmpty &&
      byMonth.isEmpty &&
      byType.isEmpty;
}

final _formulaStart = RegExp(r'^[=+\-@\t\r]');

/// One CSV cell, quoted as the web export quotes it, with a
/// formula-leading label neutralised the way the backend exporter does.
String _cell(String value) {
  final text = _formulaStart.hasMatch(value) ? "'$value" : value;
  return '"${text.replaceAll('"', '""')}"';
}

/// The dashboard CSV, section for section the file the web downloads
/// (#34). Built only after the server's download gate has allowed it;
/// see `InsightRepository.authorizeDashboardDownload`.
String dashboardCsv(DashboardSummary summary) {
  List<String> row(String section, String label, String count, String amount) =>
      [section, label, count, amount];
  final rows = <List<String>>[
    row('section', 'label', 'count', 'amount'),
    for (final dept in summary.byDepartment)
      row(
        'by_department',
        dept.name.en.isNotEmpty ? dept.name.en : dept.name.fallbackEn,
        '${dept.count ?? 0}',
        '${dept.amount ?? ''}',
      ),
    for (final stage in summary.pendingByStage)
      row(
        'pending_by_stage',
        'step ${stage.stepNo} ${stage.roleCode}',
        '${stage.count}',
        '',
      ),
    for (final typeMonth in summary.byTypeMonth)
      row(
        'by_type_month',
        '${typeMonth.typeCode} ${typeMonth.month}',
        '${typeMonth.count}',
        '',
      ),
    row(
      'returned_rate',
      '${summary.returned}/${summary.submitted}',
      '${summary.returnedPercent}',
      '',
    ),
    for (final stage in summary.avgApprovalByStage)
      row(
        'avg_approval_hours_by_stage',
        'step ${stage.stepNo} ${stage.roleCode}',
        '${stage.avgHours ?? ''}',
        '${stage.count}',
      ),
  ];
  return rows.map((cells) => cells.map(_cell).join(',')).join('\n');
}
