import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_request_view_dto.dart';

/// A wrap of grant badges, or a dash when there is nothing to show.
class AccessBadges extends StatelessWidget {
  const AccessBadges({super.key, required this.labels});

  final List<String> labels;

  @override
  Widget build(BuildContext context) => labels.isEmpty
      ? Text('-', style: flowText(Tk.tXs, color: Palette.muted))
      : Wrap(
          spacing: Tk.s1,
          runSpacing: Tk.s1,
          children: [for (final label in labels) FlowBadge(label)],
        );
}

/// The status of one request as a toned badge.
class AccessStatusBadge extends StatelessWidget {
  const AccessStatusBadge({super.key, required this.status});

  final AccessStatusViewDto status;

  @override
  Widget build(BuildContext context) =>
      FlowBadge(status.label, tone: status.tone);
}
