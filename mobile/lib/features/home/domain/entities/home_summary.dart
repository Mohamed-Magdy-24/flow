import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One month of submitted/approved counts on the dashboard.
final class DashboardMonthRow {
  const DashboardMonthRow({required this.submitted, required this.approved});

  factory DashboardMonthRow.fromPayload(PayloadDto payload) =>
      DashboardMonthRow(
        submitted: payload.number('submitted'),
        approved: payload.number('approved'),
      );

  final num? submitted;
  final num? approved;

  Map<String, Object?> toJson() =>
      ({'submitted': submitted, 'approved': approved});

  @override
  bool operator ==(Object other) =>
      other is DashboardMonthRow &&
      other.submitted == submitted &&
      other.approved == approved;

  @override
  int get hashCode => Object.hash(submitted, approved);
}

/// One pending-by-stage row: the step, its role, and how many papers wait.
final class DashboardStageRow {
  const DashboardStageRow({
    required this.stepNo,
    required this.roleCode,
    required this.count,
    required this.countValue,
  });

  factory DashboardStageRow.fromPayload(PayloadDto payload) =>
      DashboardStageRow(
        stepNo: payload.value('stepNo'),
        roleCode: payload.string('roleCode'),
        count: payload.number('count'),
        countValue: payload.value('count'),
      );

  final Object? stepNo;
  final String? roleCode;
  final num? count;
  final Object? countValue;

  Map<String, Object?> toJson() =>
      ({'stepNo': stepNo, 'roleCode': roleCode, 'count': countValue});

  @override
  bool operator ==(Object other) =>
      other is DashboardStageRow &&
      other.stepNo == stepNo &&
      other.roleCode == roleCode &&
      other.count == count &&
      other.countValue == countValue;

  @override
  int get hashCode => Object.hash(stepNo, roleCode, count, countValue);
}

/// The dashboard numbers home may show, parsed once from the summary
/// answer. A missing piece stays null/empty so the UI hides it instead
/// of printing an invented value.
final class HomeDashboardData {
  const HomeDashboardData({
    required this.byMonth,
    required this.pendingByStage,
    required this.returnedRateSubmitted,
    required this.returnedRateReturned,
  });

  factory HomeDashboardData.fromPayload(PayloadDto payload) {
    final rate = payload.dto('returnedRate');
    return HomeDashboardData(
      byMonth: [
        for (final month in payload.list('byMonth'))
          DashboardMonthRow.fromPayload(month),
      ],
      pendingByStage: [
        for (final stage in payload.list('pendingByStage'))
          DashboardStageRow.fromPayload(stage),
      ],
      returnedRateSubmitted: rate.number('submitted'),
      returnedRateReturned: rate.number('returned'),
    );
  }

  final List<DashboardMonthRow> byMonth;
  final List<DashboardStageRow> pendingByStage;
  final num? returnedRateSubmitted;
  final num? returnedRateReturned;

  Map<String, Object?> toJson() => ({
    'byMonth': [for (final month in byMonth) month.toJson()],
    'pendingByStage': [for (final stage in pendingByStage) stage.toJson()],
    'returnedRate': {
      'submitted': returnedRateSubmitted,
      'returned': returnedRateReturned,
    },
  });

  @override
  bool operator ==(Object other) =>
      other is HomeDashboardData &&
      _rowsEqual(other.byMonth, byMonth) &&
      _rowsEqual(other.pendingByStage, pendingByStage) &&
      other.returnedRateSubmitted == returnedRateSubmitted &&
      other.returnedRateReturned == returnedRateReturned;

  @override
  int get hashCode => Object.hash(
    Object.hashAll(byMonth),
    Object.hashAll(pendingByStage),
    returnedRateSubmitted,
    returnedRateReturned,
  );
}

/// One recent document on home, as the server sent it.
final class RecentDocumentRow {
  const RecentDocumentRow({
    required this.id,
    required this.summary,
    required this.number,
    required this.status,
  });

  factory RecentDocumentRow.fromPayload(PayloadDto payload) =>
      RecentDocumentRow(
        id: payload.string('id'),
        summary: payload.string('summary'),
        number: payload.string('number'),
        status: payload.string('status'),
      );

  final String? id;
  final String? summary;
  final String? number;
  final String? status;

  Map<String, Object?> toJson() =>
      ({'id': id, 'summary': summary, 'number': number, 'status': status});

  @override
  bool operator ==(Object other) =>
      other is RecentDocumentRow &&
      other.id == id &&
      other.summary == summary &&
      other.number == number &&
      other.status == status;

  @override
  int get hashCode => Object.hash(id, summary, number, status);
}

bool _rowsEqual<T>(List<T> a, List<T> b) =>
    a.length == b.length &&
    List.generate(a.length, (i) => i).every((i) => a[i] == b[i]);

/// What the home page shows: the account's counts, the dashboard numbers it may see and its recent documents.
///
/// A count is null when it was not loaded for this account (for example
/// the approval queue for a non-approver); the UI hides it instead of
/// printing an invented zero.
class HomeSummary {
  const HomeSummary({
    required this.awaiting,
    required this.review,
    required this.returned,
    required this.dashboard,
    required this.recent,
  });
  final int? awaiting, review, returned;
  final HomeDashboardData? dashboard;
  final List<RecentDocumentRow> recent;
}
