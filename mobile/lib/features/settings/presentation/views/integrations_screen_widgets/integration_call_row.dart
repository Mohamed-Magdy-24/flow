import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/integration_dto.dart';

/// One logged call: which way it crossed, what it was, when and how it
/// answered, and the state it ended in.
class IntegrationCallRow extends StatelessWidget {
  const IntegrationCallRow({
    super.key,
    required this.strings,
    required this.call,
    required this.onTap,
  });

  final Strings strings;
  final IntegrationCallDto call;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s2),
        child: FlowCard(
          padding: const EdgeInsets.all(Tk.s4),
          onTap: onTap,
          child: Row(
            children: [
              Icon(call.direction.icon, size: 16, color: Palette.muted),
              const SizedBox(width: Tk.s3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      call.eventLabel(strings),
                      style: flowText(Tk.tSm, w: FontWeight.w500),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    Text(
                      call.metaLabel(strings),
                      style: flowText(Tk.tXs, color: Palette.muted),
                      textDirection: TextDirection.ltr,
                    ),
                  ],
                ),
              ),
              FlowBadge(call.stateLabel(strings), tone: call.state.tone),
            ],
          ),
        ),
      ),
    );
  }
}
