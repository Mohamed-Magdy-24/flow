import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/departments_view.dart';

/// The departments screen, with its cubit.
class DepartmentsScreen extends StatelessWidget {
  const DepartmentsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => DepartmentsCubit(
      context.read<InsightRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const DepartmentsView(),
  );
}
