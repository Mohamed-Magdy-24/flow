import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/integrations_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen_widgets/integrations_body.dart';

/// The connections and what crossed them, read on a phone.
///
/// The web's integrations screen links a person's own external account to a factory they reach
/// and can add its source and pull mapping; this one does
/// not pretend to. It shows the state of each connection and the log of every call - what was sent
/// and what came back - and offers the one action that is honest from a phone: replay a call that
/// failed. Anything the web cannot do yet is missing here too, and the screen says so instead of
/// looking finished.
class IntegrationsScreen extends StatelessWidget {
  const IntegrationsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => IntegrationsCubit(
      context.read<AdminRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const IntegrationsBody(),
  );
}
