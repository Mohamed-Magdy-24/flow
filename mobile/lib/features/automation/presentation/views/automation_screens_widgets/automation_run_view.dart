import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_run_detail_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_run_body.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_top_bar.dart';

/// One run in full, read from the run's own cubit.
class AutomationRunView extends StatelessWidget {
  const AutomationRunView({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: const AutomationTopBar(),
      body:
          BlocSelector<
            RunDetailCubit,
            ResourceState<RunDetailData>,
            AutomationRunDetailViewDto
          >(
            selector: (state) => AutomationRunDetailViewDto.fromState(
              state,
              strings: t,
              now: DateTime.now(),
            ),
            builder: (context, dto) => AutomationRunBody(t: t, dto: dto),
          ),
    );
  }
}
