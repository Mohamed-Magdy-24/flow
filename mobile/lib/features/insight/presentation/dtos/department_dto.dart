import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/insight/domain/entities/dashboard_summary.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/dashboard_chart_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/insight_phase.dart';

/// One by-department row: where the work is piling up, and how much.
class DepartmentRowDto {
  const DepartmentRowDto({
    required this.name,
    required this.metaLine,
    required this.showDivider,
  });

  factory DepartmentRowDto.fromRow(
    DepartmentSummaryRow row, {
    required Strings strings,
    required bool showDivider,
  }) {
    final name = insightName(strings, row.name);
    final count = row.count ?? 0;
    return DepartmentRowDto(
      name: name.isEmpty ? strings('dashboardByDepartment') : name,
      metaLine: '$count · ${insightMoney(row.amount, 'EGP')}',
      showDivider: showDivider,
    );
  }

  final String name;
  final String metaLine;
  final bool showDivider;
}

/// One dashboard KPI: the same five figures the web leads with (#34).
class DashboardKpiDto {
  const DashboardKpiDto({
    required this.label,
    required this.value,
    required this.note,
  });
  final String label;
  final String value;
  final String note;
}

/// Hours as the web prints them: under an hour named, else whole hours.
String dashboardHours(Strings strings, double? hours) {
  if (hours == null) return '—';
  if (hours < 1) return strings('dashboardLessThanHour');
  return strings('dashboardHoursValue')
      .replaceAll('{hours}', Strings.ltr('${hours.round()}'));
}

/// A stage line's name: its number and the role (or person) holding it.
String dashboardStageName(Strings strings, DashboardStageRow row) {
  final role = row.roleCode.isEmpty
      ? ''
      : ' · ${strings('roles.${row.roleCode}')}';
  return '${strings('dashboardStage')} ${row.stepNo}$role';
}

/// Everything the departments screen prints.
class DepartmentsViewDto {
  const DepartmentsViewDto({
    required this.phase,
    required this.failureLabel,
    required this.kpis,
    required this.rows,
    required this.charts,
  });

  factory DepartmentsViewDto.fromState(
    ResourceState<DashboardSummary> state, {
    required Strings strings,
    required DateTime now,
    DashboardMeasure measure = DashboardMeasure.count,
  }) {
    final resolved = insightPhaseOf(state, strings);
    final summary = state is ResourceLoaded<DashboardSummary>
        ? state.data
        : null;
    DashboardKpiDto kpi(String label, String value, String note) =>
        DashboardKpiDto(
          label: strings(label),
          value: value,
          note: strings(note),
        );
    return DepartmentsViewDto(
      phase: resolved.phase,
      failureLabel: resolved.failureLabel,
      kpis: summary == null
          ? const []
          : [
              kpi(
                'dashboardKpiTotal',
                '${summary.total}',
                'dashboardKpiTotalNote',
              ),
              kpi(
                'dashboardKpiPending',
                '${summary.pending}',
                'dashboardKpiPendingNote',
              ),
              kpi(
                'dashboardKpiSubmitted',
                '${summary.submitted}',
                'dashboardKpiSubmittedNote',
              ),
              kpi(
                'dashboardKpiReturned',
                '${summary.returnedPercent}%',
                'dashboardKpiReturnedNote',
              ),
              kpi(
                'dashboardKpiAvgDecision',
                dashboardHours(strings, summary.avgDecisionHours),
                'dashboardKpiAvgDecisionNote',
              ),
            ],
      rows: [
        for (var i = 0; i < (summary?.byDepartment.length ?? 0); i++)
          DepartmentRowDto.fromRow(
            summary!.byDepartment[i],
            strings: strings,
            showDivider: i < summary.byDepartment.length - 1,
          ),
      ],
      charts: summary == null
          ? null
          : DashboardChartsDto.fromSummary(summary, strings, measure: measure),
    );
  }

  final InsightPhase phase;
  final String? failureLabel;
  final List<DashboardKpiDto> kpis;
  final List<DepartmentRowDto> rows;

  /// The chart sets (#34), null until the summary has loaded. Their
  /// presence is also what offers the CSV export.
  final DashboardChartsDto? charts;

  bool get showEmpty =>
      phase == InsightPhase.ready && rows.isEmpty && kpis.isEmpty;
}
