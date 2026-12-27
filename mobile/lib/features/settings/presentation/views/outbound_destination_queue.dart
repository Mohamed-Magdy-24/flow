import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/outbound_destination_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/destination_admin_row.dart';

/// The administrator's decision queue over the registry: every
/// address, decided or waiting, one row each.
class DestinationQueue extends StatelessWidget {
  const DestinationQueue({
    super.key,
    required this.t,
    required this.destinations,
    required this.onDecided,
  });

  final Strings t;
  final List<OutboundDestinationDto> destinations;
  final Future<void> Function() onDecided;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('destinations.queueTitle'),
          style: flowText(Tk.tLg, w: FontWeight.w600),
        ),
        const SizedBox(height: Tk.s2),
        Text(
          t('destinations.queueHint'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s3),
        if (destinations.isEmpty)
          FlowCard(
            child: Text(
              t('destinations.empty'),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          ),
        for (final destination in destinations)
          DestinationAdminRow(destination: destination, onDecided: onDecided),
      ],
    );
  }
}
