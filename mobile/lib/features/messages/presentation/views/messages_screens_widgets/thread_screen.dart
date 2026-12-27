import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/thread_cubit.dart';
import 'package:flow_mobile/features/messages/presentation/views/messages_screens_widgets/thread_view.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

/// A direct-message conversation: messages oldest first, a composer,
/// marked read on open.
class ThreadScreen extends StatelessWidget {
  const ThreadScreen({super.key, required this.id, required this.peer});
  final String id;
  final String peer;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => ThreadCubit(
      context.read<MessagingRepository>(),
      context.read<ProfileRepository>(),
      id,
    ),
    child: ThreadView(peer: peer),
  );
}
