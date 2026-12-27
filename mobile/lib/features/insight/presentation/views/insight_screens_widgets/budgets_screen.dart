import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/budgets_view.dart';

/// The budgets screen, with its cubit, opening on the current year.
class BudgetsScreen extends StatelessWidget {
  const BudgetsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) =>
        BudgetsCubit(context.read<InsightRepository>(), DateTime.now().year),
    child: const BudgetsView(),
  );
}
