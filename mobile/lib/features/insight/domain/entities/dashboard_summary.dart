import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';

/// One stage row of the dashboard summary: papers waiting there, or how
/// long approval there takes on average. [roleCode] may be a person's
/// name when the stage is assigned to one person, as the server sends it.
final class DashboardStageRow {
  const DashboardStageRow({
    required this.stepNo,
    required this.roleCode,
    required this.count,
    required this.avgHours,
  });

  factory DashboardStageRow.fromPayload(PayloadDto payload) =>
      DashboardStageRow(
        stepNo: payload.integer('stepNo') ?? 0,
        roleCode: payload.stringOr('roleCode'),
        count: payload.integer('count') ?? 0,
        avgHours: payload.decimal('avgHours'),
      );

  final int stepNo;
  final String roleCode;
  final int count;
  final double? avgHours;
}

/// One by-type-and-month row: papers of one type submitted in one month
/// (`YYYY-MM`), as the web's by-month and by-type charts read it (#34).
final class DashboardTypeMonthRow {
  const DashboardTypeMonthRow({
    required this.month,
    required this.typeCode,
    required this.count,
  });

  factory DashboardTypeMonthRow.fromPayload(PayloadDto payload) =>
      DashboardTypeMonthRow(
        month: payload.stringOr('month'),
        typeCode: payload.stringOr('typeCode'),
        count: payload.integer('count') ?? 0,
      );

  final String month;
  final String typeCode;
  final int count;
}

/// The whole dashboard summary the web charts (#34): the phone used to
/// read only its by-department rows and drop the rest of the answer.
final class DashboardSummary {
  const DashboardSummary({
    required this.byDepartment,
    required this.pendingByStage,
    required this.avgApprovalByStage,
    required this.submitted,
    required this.returned,
    required this.avgDecisionHours,
    this.byTypeMonth = const [],
  });

  factory DashboardSummary.fromPayload(PayloadDto payload) {
    final rate = payload.dto('returnedRate');
    return DashboardSummary(
      byDepartment: [
        for (final row in payload.list('byDepartment'))
          DepartmentSummaryRow.fromPayload(row),
      ],
      pendingByStage: [
        for (final row in payload.list('pendingByStage'))
          DashboardStageRow.fromPayload(row),
      ],
      avgApprovalByStage: [
        for (final row in payload.list('avgApprovalByStage'))
          DashboardStageRow.fromPayload(row),
      ],
      submitted: rate.integer('submitted') ?? 0,
      returned: rate.integer('returned') ?? 0,
      avgDecisionHours: payload.decimal('avgDecisionHours'),
      byTypeMonth: [
        for (final row in payload.list('byTypeMonth'))
          DashboardTypeMonthRow.fromPayload(row),
      ],
    );
  }

  final List<DepartmentSummaryRow> byDepartment;
  final List<DashboardStageRow> pendingByStage;
  final List<DashboardStageRow> avgApprovalByStage;
  final List<DashboardTypeMonthRow> byTypeMonth;
  final int submitted;
  final int returned;
  final double? avgDecisionHours;

  /// Papers in scope, as the web KPI counts them.
  int get total =>
      byDepartment.fold(0, (sum, row) => sum + (row.count?.toInt() ?? 0));

  /// Papers standing in review, as the web KPI counts them.
  int get pending => pendingByStage.fold(0, (sum, row) => sum + row.count);

  /// Returned share of submitted papers, whole percent; zero before any
  /// paper was submitted, never a division by nothing.
  int get returnedPercent =>
      submitted == 0 ? 0 : (returned / submitted * 100).round();

  /// Submitted per month across types, oldest first, as the web's
  /// by-month chart aggregates it.
  List<({String month, int count})> get monthTotals {
    final totals = <String, int>{};
    for (final row in byTypeMonth) {
      if (row.month.isEmpty) continue;
      totals[row.month] = (totals[row.month] ?? 0) + row.count;
    }
    final months = totals.keys.toList()..sort();
    return [for (final month in months) (month: month, count: totals[month]!)];
  }

  /// Submitted per document type across months, busiest first, as the
  /// web's by-type chart aggregates it.
  List<({String typeCode, int count})> get typeTotals {
    final totals = <String, int>{};
    for (final row in byTypeMonth) {
      if (row.typeCode.isEmpty) continue;
      totals[row.typeCode] = (totals[row.typeCode] ?? 0) + row.count;
    }
    final types = totals.keys.toList()
      ..sort((a, b) {
        final byCount = totals[b]!.compareTo(totals[a]!);
        return byCount != 0 ? byCount : a.compareTo(b);
      });
    return [for (final type in types) (typeCode: type, count: totals[type]!)];
  }
}
