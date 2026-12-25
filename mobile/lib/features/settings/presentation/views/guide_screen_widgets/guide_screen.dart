part of '../guide_screen.dart';

class GuideScreen extends StatelessWidget {
  const GuideScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => GuideCubit(
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const _GuideView(),
  );
}
