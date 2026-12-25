part of '../settings_screens.dart';

/// Read-only audit log, for accounts that hold the audit capability. The server enforces it and scopes rows to visible factories.
class AuditScreen extends StatelessWidget {
  const AuditScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => AuditCubit(context.read<CollaborationRepository>()),
    child: const _AuditView(),
  );
}
