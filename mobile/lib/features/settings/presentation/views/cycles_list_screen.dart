import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycles_list_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycles_list_screen_widgets/cycles_list_body.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Every approval cycle, as the web cycles page lists them (#34):
/// name, code, stage count, and the older versions a type no longer
/// runs. A row opens that cycle on the board editor the phone
/// already has; returning reloads, so a saved board's stage count
/// reads fresh.
class CyclesListScreen extends StatelessWidget {
  const CyclesListScreen({super.key});

  Future<void> _openBoard(
    BuildContext context,
    CycleSummaryDto cycle,
    bool isAr,
  ) async {
    final cubit = context.read<CyclesListCubit>();
    await context.pushNamed(
      FlowRoute.cycleBoard.name,
      extra: CycleBoardArgs(
        typeCode: cycle.boardTypeCode,
        title: cycle.boardTitleFor(isAr),
      ),
    );
    await cubit.reload();
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => CyclesListCubit(context.read<AdminRepository>()),
      child: Builder(
        builder: (context) => Scaffold(
          appBar: adminBar(strings, context),
          body: CyclesListBody(
            strings: strings,
            onOpenCycle: (cycle) => _openBoard(context, cycle, strings.isAr),
          ),
        ),
      ),
    );
  }
}
