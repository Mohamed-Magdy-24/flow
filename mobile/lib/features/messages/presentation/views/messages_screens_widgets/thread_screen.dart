part of '../messages_screens.dart';

/// A direct-message conversation: messages oldest first, a composer, marked read on open.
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
    child: _ThreadView(peer: peer),
  );
}
