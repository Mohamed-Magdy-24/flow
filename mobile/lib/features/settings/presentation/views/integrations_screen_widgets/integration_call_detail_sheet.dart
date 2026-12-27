import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/integration_dto.dart';

/// What one call sent and what came back, with the replay action when
/// it is my own failed outbound call.
class IntegrationCallDetailSheet extends StatelessWidget {
  const IntegrationCallDetailSheet({
    super.key,
    required this.strings,
    required this.call,
    required this.onReplay,
  });

  final Strings strings;
  final IntegrationCallDto call;
  final VoidCallback onReplay;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: ConstrainedBox(
        // Never taller than the screen: the sheet scrolls on a short
        // landscape phone instead of overflowing.
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * 0.9,
        ),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(Tk.s4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                call.eventLabel(strings),
                style: flowText(Tk.tMd, w: FontWeight.w600),
              ),
              const SizedBox(height: Tk.s2),
              Text(
                call.endpointLabel,
                style: flowText(Tk.tXs, color: Palette.muted),
                textDirection: TextDirection.ltr,
              ),
              const SizedBox(height: Tk.s3),
              Text(
                '${strings('integrations.sent')}:',
                style: flowText(
                  Tk.tXs,
                  w: FontWeight.w600,
                  color: Palette.muted,
                ),
              ),
              ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: (MediaQuery.sizeOf(context).height * 0.3).clamp(
                    96.0,
                    320.0,
                  ),
                ),
                child: SingleChildScrollView(
                  child: SelectableText(
                    call.requestJson,
                    style: flowText(12, height: 1.45),
                    textDirection: TextDirection.ltr,
                  ),
                ),
              ),
              const SizedBox(height: Tk.s3),
              Text(
                '${strings('integrations.received')}:',
                style: flowText(
                  Tk.tXs,
                  w: FontWeight.w600,
                  color: Palette.muted,
                ),
              ),
              Text(
                call.receivedLabel(strings),
                style: flowText(Tk.tSm, height: 1.5),
                textDirection: call.error != null ? null : TextDirection.ltr,
              ),
              if (call.canReplay)
                Padding(
                  padding: const EdgeInsets.only(top: Tk.s4),
                  child: FilledButton(
                    onPressed: () {
                      Navigator.of(context).pop();
                      onReplay();
                    },
                    child: Text(strings('integrations.replay')),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Opens the call detail sheet for [call].
void openIntegrationCall(
  BuildContext context,
  Strings strings,
  IntegrationCallDto call,
  VoidCallback onReplay,
) {
  showModalBottomSheet<void>(
    context: context,
    backgroundColor: Palette.surface,
    isScrollControlled: true,
    builder: (_) => IntegrationCallDetailSheet(
      strings: strings,
      call: call,
      onReplay: onReplay,
    ),
  );
}
