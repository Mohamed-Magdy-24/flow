import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/insight_phase.dart';

/// Money, grouped and isolated so a figure keeps its own direction inside
/// an Arabic line.
String insightMoney(Object? value, String currency) =>
    Strings.ltr(formatMoney(value, currency));

/// A row's name in the reader's language. The budget lines name their
/// department and type with a prefix; the dashboard's by-department rows
/// carry a plain name pair.
String insightName(Strings t, InsightName name) {
  String pick(String a, String b) =>
      t.isAr ? (a.isEmpty ? b : a) : (b.isEmpty ? a : b);
  final prefixed = pick(name.ar, name.en);
  if (prefixed.isNotEmpty) return prefixed;
  return pick(name.fallbackAr, name.fallbackEn);
}

/// One money figure on a budget card.
class BudgetFigureDto {
  const BudgetFigureDto({
    required this.label,
    required this.value,
    this.danger = false,
  });

  final String label;
  final String value;
  final bool danger;
}

/// One budget line, display-ready: its four figures in two rows.
class BudgetCardDto {
  const BudgetCardDto({
    required this.typeName,
    required this.departmentName,
    required this.firstRow,
    required this.secondRow,
    required this.departmentId,
    required this.docTypeId,
    required this.fiscalYear,
    required this.currency,
    required this.allocatedValue,
    required this.editable,
    required this.editLabel,
    required this.yearLabel,
    required this.initialAmount,
  });

  factory BudgetCardDto.fromRow(
    BudgetLineRow line, {
    required Strings strings,
    bool canEdit = false,
  }) {
    final currency = line.currency ?? 'EGP';
    final allocated = line.allocated ?? 0;
    final remaining = line.remaining ?? 0;
    final notSet = strings('budgetsNotSet');
    final typeName = insightName(strings, line.typeName);
    return BudgetCardDto(
      typeName: typeName,
      departmentName: insightName(strings, line.departmentName),
      departmentId: line.departmentId,
      docTypeId: line.docTypeId,
      fiscalYear: line.fiscalYear,
      currency: currency,
      allocatedValue: allocated,
      // A line the server named fully, and a role it grants budgets to:
      // the same gate the web edits under. Anything less stays read-only
      // here and the server refuses the write regardless.
      editable:
          canEdit &&
          line.departmentId.isNotEmpty &&
          line.docTypeId.isNotEmpty &&
          line.fiscalYear > 0,
      editLabel: strings('budgetsSetAllocated').replaceAll('{type}', typeName),
      yearLabel: Strings.ltr('${line.fiscalYear}'),
      initialAmount: allocated > 0
          ? (allocated == allocated.truncate()
                ? '${allocated.toInt()}'
                : '$allocated')
          : '',
      firstRow: [
        BudgetFigureDto(
          label: strings('budgetsAllocated'),
          value: allocated == 0 ? notSet : insightMoney(allocated, currency),
        ),
        BudgetFigureDto(
          label: strings('budgetsSpent'),
          value: insightMoney(line.spent, currency),
        ),
      ],
      secondRow: [
        BudgetFigureDto(
          label: strings('budgetsConsumed'),
          value: insightMoney(line.consumed, currency),
        ),
        // Red means one thing: an allocation exists and the money has gone
        // past it. Nothing allocated is an absence, not a warning, and it
        // must not read as an overspend.
        BudgetFigureDto(
          label: strings('budgetsRemaining'),
          value: allocated == 0 ? notSet : insightMoney(remaining, currency),
          danger: allocated > 0 && remaining < 0,
        ),
      ],
    );
  }

  final String typeName;
  final String departmentName;
  final List<BudgetFigureDto> firstRow;
  final List<BudgetFigureDto> secondRow;
  final String departmentId;
  final String docTypeId;
  final int fiscalYear;
  final String currency;
  final num allocatedValue;
  final bool editable;
  final String editLabel;
  final String yearLabel;
  final String initialAmount;
}

/// Everything the budgets screen prints, for the year being shown.
class BudgetsViewDto {
  const BudgetsViewDto({
    required this.phase,
    required this.failureLabel,
    required this.yearLabel,
    required this.rows,
    required this.emptyLabel,
  });

  factory BudgetsViewDto.fromState(
    ResourceState<List<BudgetLineRow>> state, {
    required Strings strings,
    required int year,
    required DateTime now,
    bool canEdit = false,
  }) {
    final resolved = insightPhaseOf(state, strings);
    return BudgetsViewDto(
      phase: resolved.phase,
      failureLabel: resolved.failureLabel,
      yearLabel: Strings.ltr('$year'),
      rows: state is ResourceLoaded<List<BudgetLineRow>>
          ? [
              for (final line in state.data)
                BudgetCardDto.fromRow(line, strings: strings, canEdit: canEdit),
            ]
          : const [],
      // The web tells an editor why no line exists yet; a reader only
      // needs that none does.
      emptyLabel: canEdit
          ? '${strings('budgetsEmpty')}\n${strings('budgetsEmptyHint')}'
          : strings('budgetsEmpty'),
    );
  }

  final InsightPhase phase;
  final String? failureLabel;
  final String yearLabel;
  final List<BudgetCardDto> rows;
  final String emptyLabel;

  bool get showEmpty => phase == InsightPhase.ready && rows.isEmpty;
}
