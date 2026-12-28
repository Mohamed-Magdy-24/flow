import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_dto.dart';

/// The most the server accepts on one line; past it the write is refused.
const num budgetAllocationMax = 1000000000000;

/// Reads an amount as typed, in either digit set. Empty is zero — no
/// limit — exactly as the web's cleared field saves. Null when the text
/// is not an amount the server would take: letters, a negative, or past
/// [budgetAllocationMax]. Money keeps two places, as the server keeps it.
num? parseBudgetAmount(String text) {
  final normalized = text
      .trim()
      .replaceAll(RegExp(r'[\s,]'), '')
      .replaceAll('٬', '')
      .replaceAll('٫', '.')
      .replaceAllMapped(
        RegExp(r'[٠-٩۰-۹]'),
        (m) => '${m[0]!.codeUnitAt(0) % 16}',
      );
  if (normalized.isEmpty) return 0;
  final value = num.tryParse(normalized);
  if (value == null || !value.isFinite || value < 0) return null;
  if (value > budgetAllocationMax) return null;
  final rounded = (value * 100).round() / 100;
  return rounded == rounded.truncate() ? rounded.toInt() : rounded;
}

/// One line's allocation being edited: what the dialog prints, and the
/// write it makes. Built from the card the person tapped, so the dialog
/// never re-reads a payload or decides a rule in its build.
class BudgetEditDto {
  const BudgetEditDto({
    required this.title,
    required this.departmentName,
    required this.yearLabel,
    required this.currency,
    required this.initialAmount,
    required this.hasLimit,
    required this.allocationOf,
  });

  factory BudgetEditDto.fromCard(BudgetCardDto line) => BudgetEditDto(
    title: line.editLabel,
    departmentName: line.departmentName,
    yearLabel: line.yearLabel,
    currency: line.currency,
    initialAmount: line.initialAmount,
    hasLimit: line.allocatedValue > 0,
    allocationOf: (allocated) => BudgetAllocation(
      departmentId: line.departmentId,
      docTypeId: line.docTypeId,
      fiscalYear: line.fiscalYear,
      allocated: allocated,
      currency: line.currency,
    ),
  );

  final String title;
  final String departmentName;
  final String yearLabel;
  final String currency;

  /// The amount the field opens with: the line's allocation, or empty
  /// when none is set, as on the web.
  final String initialAmount;

  /// Whether clearing the limit is offered: only a set limit can go.
  final bool hasLimit;

  /// The write for an amount the person confirmed.
  final BudgetAllocation Function(num allocated) allocationOf;
}
