part of '../home_screen.dart';

class _HomeBody extends StatelessWidget {
  const _HomeBody({required this.screen});
  final HomeView screen;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<HomeCubit, ResourceState<HomeSummary>, ResourceState<HomeSummary>>(selector: (state) => state, builder: (context, state) => _page(context, state),
      );
}
