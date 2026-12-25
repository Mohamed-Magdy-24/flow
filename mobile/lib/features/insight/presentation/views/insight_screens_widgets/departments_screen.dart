part of '../insight_screens.dart';

class DepartmentsScreen extends StatelessWidget {
  const DepartmentsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => DepartmentsCubit(context.read<InsightRepository>()),
    child: const _DepartmentsView(),
  );
}
