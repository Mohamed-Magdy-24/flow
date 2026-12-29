import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/insight/domain/entities/dashboard_summary.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/department_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/insight_phase.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/dashboard_department_card.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/insight_top_bar.dart';

/// One by-department row inside the departments card.
class DepartmentRow extends StatelessWidget {
  const DepartmentRow({super.key, required this.row});

  final DepartmentRowDto row;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      Padding(
        padding: const EdgeInsets.symmetric(vertical: Tk.s2),
        child: Row(
          children: [
            Expanded(
              child: Text(
                row.name,
                style: flowText(Tk.tSm, w: FontWeight.w600),
              ),
            ),
            Text(
              row.metaLine,
              textDirection: TextDirection.ltr,
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
          ],
        ),
      ),
      if (row.showDivider) const Divider(height: Tk.s4),
    ],
  );
}

/// One KPI figure with its label and note, as on the web (#34).
class DashboardKpiTile extends StatelessWidget {
  const DashboardKpiTile({super.key, required this.kpi});

  final DashboardKpiDto kpi;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(kpi.label, style: flowText(Tk.tXs, color: Palette.muted)),
      const SizedBox(height: Tk.s1),
      Text(
        kpi.value,
        textDirection: TextDirection.ltr,
        style: flowText(Tk.tLg, w: FontWeight.w600),
      ),
      Text(kpi.note, style: flowText(Tk.tXs, color: Palette.muted)),
    ],
  );
}

/// Where the work is piling up, by department.
class DepartmentsView extends StatelessWidget {
  const DepartmentsView({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: const InsightTopBar(),
      body:
          BlocSelector<
            DepartmentsCubit,
            ResourceState<DashboardSummary>,
            DepartmentsViewDto
          >(
            selector: (state) => DepartmentsViewDto.fromState(
              state,
              strings: t,
              now: DateTime.now(),
              measure: context.read<DepartmentsCubit>().measure,
            ),
            builder: (context, dto) => ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                const InsightScreenHead(
                  titleKey: 'navDashboards',
                  subtitleKey: 'dashboardByDepartment',
                  readOnlyKey: 'dashboardsListOnly',
                ),
                if (dto.failureLabel case final String message)
                  InsightMessageCard(message: message),
                if (dto.phase == InsightPhase.loading)
                  FlowLoadingView(size: 64, inCard: true),
                if (dto.showEmpty)
                  InsightMessageCard(message: t('dashboardEmpty')),
                if (dto.kpis.isNotEmpty) ...[
                  DepartmentsKpiCard(kpis: dto.kpis),
                  const SizedBox(height: Tk.s3),
                ],
                if (dto.charts case final charts?)
                  DashboardChartsStack(charts: charts),
                if (dto.rows.isNotEmpty)
                  FlowCard(
                    child: Column(
                      children: [
                        for (final row in dto.rows) DepartmentRow(row: row),
                      ],
                    ),
                  ),
              ],
            ),
          ),
    );
  }
}

/// The department figures, laid out as wrapping tiles.
class DepartmentsKpiCard extends StatelessWidget {
  const DepartmentsKpiCard({super.key, required this.kpis});

  final List<DashboardKpiDto> kpis;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Wrap(
      spacing: Tk.s5,
      runSpacing: Tk.s4,
      children: [
        for (final kpi in kpis)
          SizedBox(width: 140, child: DashboardKpiTile(kpi: kpi)),
      ],
    ),
  );
}
