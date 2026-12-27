import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/location_dto.dart';

/// One location row: code and name, its address when it has one, and
/// whether it is active.
class LocationCard extends StatelessWidget {
  const LocationCard({
    super.key,
    required this.strings,
    required this.location,
    required this.onTap,
  });

  final Strings strings;
  final LocationDto location;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        onTap: onTap,
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    location.titleFor(strings.isAr),
                    style: flowText(Tk.tMd, w: FontWeight.w600),
                  ),
                  if (location.hasAddress)
                    Text(
                      location.addressLabel,
                      style: flowText(Tk.tXs, color: Palette.muted),
                    ),
                ],
              ),
            ),
            FlowBadge(
              location.active ? strings('active') : strings('inactive'),
              tone: location.active ? Tone.success : Tone.neutral,
            ),
          ],
        ),
      ),
    );
  }
}
