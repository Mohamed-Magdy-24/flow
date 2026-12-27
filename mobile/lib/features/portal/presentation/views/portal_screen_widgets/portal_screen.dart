import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/portal/domain/repositories/portal_repository.dart';
import 'package:flow_mobile/features/portal/presentation/cubit/portal_cubit.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen_widgets/portal_view.dart';

/// The portal screen, with its cubit.
class PortalScreen extends StatelessWidget {
  const PortalScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => PortalCubit(
      context.read<PortalRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const PortalView(),
  );
}
