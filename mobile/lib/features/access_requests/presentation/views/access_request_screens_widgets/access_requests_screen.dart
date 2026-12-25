part of '../access_request_screens.dart';

/// The approver inbox: pending requests with the requester's profile, then the answered ones.
class AccessRequestsScreen extends StatelessWidget {
  const AccessRequestsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => AccessRequestsCubit(
      context.read<AccessRequestRepository>(),
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const _AccessRequestsView(),
  );
}
