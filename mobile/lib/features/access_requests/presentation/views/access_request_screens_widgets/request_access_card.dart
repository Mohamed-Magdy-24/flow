part of '../access_request_screens.dart';

/// The account-screen card: send a request, watch the pending one, withdraw it, read the answer.
class RequestAccessCard extends StatelessWidget {
  const RequestAccessCard({super.key, required this.me});
  final PayloadDto me;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => RequestAccessCubit(
      context.read<AccessRequestRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: _RequestAccessView(me: me),
  );
}
