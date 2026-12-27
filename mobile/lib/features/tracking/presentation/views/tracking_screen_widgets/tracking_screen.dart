import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/tracking/domain/repositories/tracking_repository.dart';
import 'package:flow_mobile/features/tracking/presentation/cubit/tracking_cubit.dart';
import 'package:flow_mobile/features/tracking/presentation/views/tracking_screen_widgets/tracking_view.dart';

/// The tracking screen, with its cubit.
class TrackingScreen extends StatelessWidget {
  const TrackingScreen({
    super.key,
    required this.onOpenDoc,
    this.sites = const [],
  });

  final void Function(String id) onOpenDoc;
  final List<PayloadDto> sites;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => TrackingCubit(context.read<TrackingRepository>()),
    child: TrackingView(onOpenDoc: onOpenDoc, sites: sites),
  );
}
