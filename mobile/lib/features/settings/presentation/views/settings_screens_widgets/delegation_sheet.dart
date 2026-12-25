part of '../settings_screens.dart';

class _DelegationSheet extends StatelessWidget {
  const _DelegationSheet({
    required this.contacts,
    required this.myId,
    required this.myName,
  });
  final List<Map<String, dynamic>> contacts;
  final String? myId;
  final String myName;
  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => DelegationFormCubit(
      context.read<CollaborationRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: _DelegationForm(contacts: contacts, myId: myId, myName: myName),
  );
}
