part of '../access_request_screens.dart';

/// The request form: reason plus roles, factories, document types and capabilities, limited to what the grant model offers.
class _AskSheet extends StatelessWidget {
  const _AskSheet({required this.opts, required this.me});
  final AccessOptions opts;
  final PayloadDto me;
  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => AskAccessCubit(
      context.read<AccessRequestRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: _AskForm(opts: opts, me: me),
  );
}
