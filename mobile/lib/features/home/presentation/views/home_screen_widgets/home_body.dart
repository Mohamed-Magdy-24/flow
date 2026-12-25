part of '../home_screen.dart';

class _HomeBody extends StatelessWidget {
  const _HomeBody({required this.screen});
  final HomeView screen;

  @override
  Widget build(BuildContext context) =>
      BlocBuilder<HomeCubit, ResourceState<HomeSummary>>(
        builder: (context, state) => _page(context, state),
      );
}
