import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/department_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/insight_phase.dart';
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
            ResourceState<PayloadDto>,
            DepartmentsViewDto
          >(
            selector: (state) => DepartmentsViewDto.fromState(
              state,
              strings: t,
              now: DateTime.now(),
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
