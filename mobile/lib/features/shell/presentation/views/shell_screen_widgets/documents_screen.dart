part of '../shell_screen.dart';

class DocumentsScreen extends StatelessWidget {
  const DocumentsScreen({super.key, this.now});

  /// Clock for the home greeting; tests inject a fixed time. Defaults to the real clock.
  final DateTime Function()? now;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => ShellCubit(
      context.read<ShellRepository>(),
      context.read<ProfileRepository>(),
    ),
    child: _ShellView(now: now),
  );
}
