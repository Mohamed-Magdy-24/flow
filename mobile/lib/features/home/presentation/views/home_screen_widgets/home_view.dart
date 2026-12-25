part of '../home_screen.dart';

class HomeView extends StatelessWidget {
  const HomeView({
    super.key,
    required this.me,
    required this.approver,
    required this.onOpenDoc,
    required this.onGo,
    this.sites = const [],
    this.onSite,
    this.now,
  });
  final Map<String, dynamic>? me;
  final bool approver;
  final void Function(String id) onOpenDoc;
  final void Function(String target) onGo;
  final List<Map<String, dynamic>> sites;
  final VoidCallback? onSite;

  /// Clock for the greeting; tests inject a fixed time. Defaults to the real clock.
  final DateTime Function()? now;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => HomeCubit(
      context.read<HomeRepository>(),
      approver: approver,
      dashboards:
          ((me?['effective'] as Map<String, dynamic>?) ??
              const {})['dashboards'] ==
          true,
    ),
    child: _HomeBody(screen: this),
  );
}
