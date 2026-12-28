import 'package:flow_mobile/core/domain/payload_dto.dart';

/// A name the server sends in both languages, with the plain pair as the
/// fallback when the prefixed pair is absent. The view picks the reader's
/// language; parsing the keys happens once, here.
final class InsightName {
  const InsightName({
    required this.ar,
    required this.en,
    required this.fallbackAr,
    required this.fallbackEn,
  });

  factory InsightName.fromPayload(PayloadDto payload, String prefix) =>
      InsightName(
        ar: payload.stringOr('${prefix}NameAr').trim(),
        en: payload.stringOr('${prefix}NameEn').trim(),
        fallbackAr: payload.stringOr('nameAr').trim(),
        fallbackEn: payload.stringOr('nameEn').trim(),
      );

  final String ar;
  final String en;
  final String fallbackAr;
  final String fallbackEn;
}

/// One budget line: department, document type, and the money figures.
final class BudgetLineRow {
  const BudgetLineRow({
    required this.departmentId,
    required this.docTypeId,
    required this.fiscalYear,
    required this.typeName,
    required this.departmentName,
    required this.currency,
    required this.allocated,
    required this.remaining,
    required this.spent,
    required this.consumed,
  });

  factory BudgetLineRow.fromPayload(PayloadDto payload) => BudgetLineRow(
    departmentId: payload.stringOr('departmentId'),
    docTypeId: payload.stringOr('docTypeId'),
    fiscalYear: payload.number('fiscalYear')?.toInt() ?? 0,
    typeName: InsightName.fromPayload(payload, 'type'),
    departmentName: InsightName.fromPayload(payload, 'department'),
    currency: payload.string('currency'),
    allocated: payload.number('allocated'),
    remaining: payload.number('remaining'),
    spent: payload.value('spent'),
    consumed: payload.value('consumed'),
  );

  final String departmentId;
  final String docTypeId;
  final int fiscalYear;
  final InsightName typeName;
  final InsightName departmentName;
  final String? currency;
  final num? allocated;
  final num? remaining;
  final Object? spent;
  final Object? consumed;
}

/// One allocation being set on a budget line: the web's only budget
/// write. Zero allocated is no limit, which is also how a limit is
/// cleared; lines themselves exist because a department and an
/// amount-carrying document type do, so there is no create or delete.
final class BudgetAllocation {
  const BudgetAllocation({
    required this.departmentId,
    required this.docTypeId,
    required this.fiscalYear,
    required this.allocated,
    required this.currency,
  });

  final String departmentId;
  final String docTypeId;
  final int fiscalYear;
  final num allocated;
  final String currency;
}

/// One by-department row from the dashboard summary.
final class DepartmentSummaryRow {
  const DepartmentSummaryRow({
    required this.name,
    required this.count,
    required this.amount,
  });

  factory DepartmentSummaryRow.fromPayload(PayloadDto payload) =>
      DepartmentSummaryRow(
        name: InsightName.fromPayload(payload, 'department'),
        count: payload.number('count'),
        amount: payload.value('amount'),
      );

  final InsightName name;
  final num? count;
  final Object? amount;
}

/// One per-person monitoring row (#34): what they raised and what waits
/// on them, read from the papers themselves.
final class MonitoringPersonRow {
  const MonitoringPersonRow({
    required this.fullName,
    required this.departmentName,
    required this.raised,
    required this.withdrawn,
    required this.paid,
    required this.purchasing,
    required this.waitingOnThem,
    required this.avgDecisionHours,
  });

  factory MonitoringPersonRow.fromPayload(PayloadDto payload) {
    final counts = payload.dto('counts');
    int count(String key) => switch (counts.value(key)) {
      final num v => v.toInt(),
      _ => 0,
    };
    return MonitoringPersonRow(
      fullName: payload.stringOr('fullName'),
      departmentName: InsightName.fromPayload(payload, 'department'),
      raised: count('raised'),
      withdrawn: count('withdrawn'),
      paid: count('paid'),
      purchasing: count('purchasing'),
      waitingOnThem: switch (payload.value('waitingOnThem')) {
        final num v => v.toInt(),
        _ => 0,
      },
      avgDecisionHours: switch (payload.value('avgDecisionHours')) {
        final num v => v.toDouble(),
        _ => null,
      },
    );
  }

  final String fullName;
  final InsightName departmentName;
  final int raised;
  final int withdrawn;
  final int paid;
  final int purchasing;
  final int waitingOnThem;
  final double? avgDecisionHours;

  bool get active => raised > 0 || waitingOnThem > 0;
}
