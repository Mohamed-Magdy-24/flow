import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/insight_phase.dart';

/// One by-department row: where the work is piling up, and how much.
class DepartmentRowDto {
  const DepartmentRowDto({
    required this.name,
    required this.metaLine,
    required this.showDivider,
  });

  factory DepartmentRowDto.fromPayload(
    PayloadDto row, {
    required Strings strings,
    required bool showDivider,
  }) {
    final name = insightName(strings, row, 'department');
    final count = row.number('count') ?? 0;
    return DepartmentRowDto(
      name: name.isEmpty ? strings('dashboardByDepartment') : name,
      metaLine: '$count · ${insightMoney(row.value('amount'), 'EGP')}',
      showDivider: showDivider,
    );
  }

  final String name;
  final String metaLine;
  final bool showDivider;
}

/// Everything the departments screen prints.
class DepartmentsViewDto {
  const DepartmentsViewDto({
    required this.phase,
    required this.failureLabel,
    required this.rows,
  });

  factory DepartmentsViewDto.fromState(
    ResourceState<PayloadDto> state, {
    required Strings strings,
    required DateTime now,
  }) {
    final resolved = insightPhaseOf(state, strings);
    final rows = state is ResourceLoaded<PayloadDto>
        ? state.data.list('byDepartment')
        : const <PayloadDto>[];
    return DepartmentsViewDto(
      phase: resolved.phase,
      failureLabel: resolved.failureLabel,
      rows: [
        for (var i = 0; i < rows.length; i++)
          DepartmentRowDto.fromPayload(
            rows[i],
            strings: strings,
            showDivider: i < rows.length - 1,
          ),
      ],
    );
  }

  final InsightPhase phase;
  final String? failureLabel;
  final List<DepartmentRowDto> rows;

  bool get showEmpty => phase == InsightPhase.ready && rows.isEmpty;
}
