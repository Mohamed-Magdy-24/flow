part of '../settings_screens.dart';

/// Delegations: who approves for whom, and when. Gated on admin.delegations; the delegate list is the same contact list the inbox uses.
class DelegationsScreen extends StatelessWidget {
  const DelegationsScreen({
    super.key,
    required this.myId,
    this.myName = '',
    this.canManage = true,
  });
  final bool canManage;
  final String? myId;
  final String myName;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => DelegationsCubit(
      context.read<CollaborationRepository>(),
      context.read<NoticeCubit>(),
      canManage: canManage,
    ),
    child: _DelegationsView(screen: this),
  );
}
