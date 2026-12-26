part of '../tracking_screen.dart';

class _TrackingView extends StatelessWidget {
  const _TrackingView({required this.onOpenDoc, required this.sites});
  final void Function(String id) onOpenDoc;
  final List<PayloadDto> sites;

  @override
  Widget build(BuildContext context) =>
      BlocBuilder<TrackingCubit, TrackingState>(
        builder: (context, state) => _page(context, state),
      );
}
