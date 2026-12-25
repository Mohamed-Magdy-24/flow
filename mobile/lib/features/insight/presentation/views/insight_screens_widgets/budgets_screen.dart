part of '../insight_screens.dart';

class BudgetsScreen extends StatelessWidget {
  const BudgetsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) =>
        BudgetsCubit(context.read<InsightRepository>(), DateTime.now().year),
    child: const _BudgetsView(),
  );
}
