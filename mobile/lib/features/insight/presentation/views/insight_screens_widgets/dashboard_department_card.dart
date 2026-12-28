import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/dashboard_chart_dto.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/dashboard_chart_card.dart';

/// The web pie's measure tabs (#34): count of papers or their amount,
/// over the same by-department rows. The cubit holds the pick.
class DashboardMeasureToggle extends StatelessWidget {
  const DashboardMeasureToggle({super.key, required this.measure});

  final DashboardMeasure measure;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<DepartmentsCubit>();
    return Wrap(
      spacing: Tk.s2,
      children: [
        ChoiceChip(
          label: Text(t('dashboardMeasureCount')),
          selected: measure == DashboardMeasure.count,
          onSelected: (_) => cubit.setMeasure(DashboardMeasure.count),
        ),
        ChoiceChip(
          label: Text(t('dashboardMeasureAmount')),
          selected: measure == DashboardMeasure.amount,
          onSelected: (_) => cubit.setMeasure(DashboardMeasure.amount),
        ),
      ],
    );
  }
}

/// The by-department chart with its measure toggle (#34), the phone's
/// reading of the web pie card: same rows, same two measures, and the
/// amount total the web prints in the pie's centre.
class DashboardDepartmentChartCard extends StatelessWidget {
  const DashboardDepartmentChartCard({super.key, required this.charts});

  final DashboardChartsDto charts;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('dashboardByDepartment'),
            style: flowText(Tk.tSm, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s2),
          DashboardMeasureToggle(measure: charts.measure),
          if (charts.departmentTotalLabel case final total?)
            Padding(
              padding: const EdgeInsets.only(top: Tk.s2),
              child: Text(
                total,
                textDirection: TextDirection.ltr,
                style: flowText(Tk.tLg, w: FontWeight.w600),
              ),
            ),
          if (charts.byDepartment.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: Tk.s2),
              child: Text(
                t('dashboardEmpty'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
          for (final bar in charts.byDepartment) DashboardBarRow(bar: bar),
        ],
      ),
    );
  }
}

/// The dashboard's chart stack (#34): export first, then the web's
/// chart panels in the web's order.
class DashboardChartsStack extends StatelessWidget {
  const DashboardChartsStack({super.key, required this.charts});

  final DashboardChartsDto charts;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const DashboardExportButton(),
      const SizedBox(height: Tk.s3),
      DashboardDepartmentChartCard(charts: charts),
      const SizedBox(height: Tk.s3),
      DashboardChartCard(
        titleKey: 'dashboardPendingByStage',
        bars: charts.pendingByStage,
      ),
      const SizedBox(height: Tk.s3),
      DashboardChartCard(
        titleKey: 'dashboardAvgByStage',
        bars: charts.avgByStage,
      ),
      const SizedBox(height: Tk.s3),
      DashboardChartCard(titleKey: 'dashboardByMonth', bars: charts.byMonth),
      const SizedBox(height: Tk.s3),
      DashboardChartCard(titleKey: 'dashboardByType', bars: charts.byType),
      const SizedBox(height: Tk.s3),
    ],
  );
}
