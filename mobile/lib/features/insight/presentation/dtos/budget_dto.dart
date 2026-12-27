import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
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
String insightName(Strings t, PayloadDto row, String prefix) {
  String pick(String a, String b) =>
      t.isAr ? (a.isEmpty ? b : a) : (b.isEmpty ? a : b);
  final prefixed = pick(
    row.stringOr('${prefix}NameAr').trim(),
    row.stringOr('${prefix}NameEn').trim(),
  );
  if (prefixed.isNotEmpty) return prefixed;
  return pick(row.stringOr('nameAr').trim(), row.stringOr('nameEn').trim());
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
  });

  factory BudgetCardDto.fromPayload(
    PayloadDto line, {
    required Strings strings,
  }) {
    final currency = line.string('currency') ?? 'EGP';
    final allocated = line.number('allocated') ?? 0;
    final remaining = line.number('remaining') ?? 0;
    final notSet = strings('budgetsNotSet');
    return BudgetCardDto(
      typeName: insightName(strings, line, 'type'),
      departmentName: insightName(strings, line, 'department'),
      firstRow: [
        BudgetFigureDto(
          label: strings('budgetsAllocated'),
          value: allocated == 0 ? notSet : insightMoney(allocated, currency),
        ),
        BudgetFigureDto(
          label: strings('budgetsSpent'),
          value: insightMoney(line.value('spent'), currency),
        ),
      ],
      secondRow: [
        BudgetFigureDto(
          label: strings('budgetsConsumed'),
          value: insightMoney(line.value('consumed'), currency),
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
}

/// Everything the budgets screen prints, for the year being shown.
class BudgetsViewDto {
  const BudgetsViewDto({
    required this.phase,
    required this.failureLabel,
    required this.yearLabel,
    required this.rows,
  });

  factory BudgetsViewDto.fromState(
    ResourceState<List<PayloadDto>> state, {
    required Strings strings,
    required int year,
    required DateTime now,
  }) {
    final resolved = insightPhaseOf(state, strings);
    return BudgetsViewDto(
      phase: resolved.phase,
      failureLabel: resolved.failureLabel,
      yearLabel: Strings.ltr('$year'),
      rows: state is ResourceLoaded<List<PayloadDto>>
          ? [
              for (final line in state.data)
                BudgetCardDto.fromPayload(line, strings: strings),
            ]
          : const [],
    );
  }

  final InsightPhase phase;
  final String? failureLabel;
  final String yearLabel;
  final List<BudgetCardDto> rows;

  bool get showEmpty => phase == InsightPhase.ready && rows.isEmpty;
}
