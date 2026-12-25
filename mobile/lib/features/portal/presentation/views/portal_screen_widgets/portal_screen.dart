part of '../portal_screen.dart';

class PortalScreen extends StatelessWidget {
  const PortalScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => PortalCubit(
      context.read<PortalRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const _PortalView(),
  );
}
