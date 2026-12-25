part of '../tracking_screen.dart';

/// Paper tracking: documents that stopped moving, and who holds how many. The server scopes both lists to the factories this account may see.
class TrackingScreen extends StatelessWidget {
  const TrackingScreen({
    super.key,
    required this.onOpenDoc,
    this.sites = const [],
  });
  final void Function(String id) onOpenDoc;
  final List<Map<String, dynamic>> sites;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => TrackingCubit(context.read<TrackingRepository>()),
    child: _TrackingView(onOpenDoc: onOpenDoc, sites: sites),
  );
}
