import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/integration_dto.dart';

/// One connection: its name, whether it is enabled, the location it
/// belongs to, and the endpoints it calls.
class IntegrationConnectionCard extends StatelessWidget {
  const IntegrationConnectionCard({
    super.key,
    required this.strings,
    required this.connection,
  });

  final Strings strings;
  final IntegrationConnectionDto connection;

  @override
  Widget build(BuildContext context) {
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s3),
        child: FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      connection.titleFor(strings.isAr),
                      style: flowText(Tk.tMd, w: FontWeight.w600),
                    ),
                  ),
                  FlowBadge(
                    connection.enabledLabel(strings),
                    tone: connection.enabledTone,
                  ),
                ],
              ),
              if (connection.hasSite) ...[
                const SizedBox(height: Tk.s2),
                Text(
                  connection.factoryLabel(strings),
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
              ],
              if (connection.endpointUrls.isNotEmpty) ...[
                const SizedBox(height: Tk.s2),
                for (final url in connection.endpointUrls)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      url,
                      style: flowText(Tk.tXs, color: Palette.muted),
                      textDirection: TextDirection.ltr,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
