import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/budgets_view.dart';

/// The budgets screen, with its cubit, opening on the current year.
/// [canEdit] is the account's `budgets` grant, as the web gates on it.
class BudgetsScreen extends StatelessWidget {
  const BudgetsScreen({super.key, this.canEdit = false});

  final bool canEdit;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => BudgetsCubit(
      context.read<InsightRepository>(),
      DateTime.now().year,
      context.read<NoticeCubit>(),
    ),
    child: BudgetsView(canEdit: canEdit),
  );
}
