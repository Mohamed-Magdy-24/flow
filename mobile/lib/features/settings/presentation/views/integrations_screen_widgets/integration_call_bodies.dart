import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/integration_dto.dart';

/// What the call sent and what came back, each labelled, with the sent body
/// scrollable so a long payload stays readable on a short phone.
class IntegrationCallBodies extends StatelessWidget {
  const IntegrationCallBodies({
    super.key,
    required this.strings,
    required this.call,
  });

  final Strings strings;
  final IntegrationCallDto call;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        '${strings('integrations.sent')}:',
        style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted),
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
        style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted),
      ),
      Text(
        call.receivedLabel(strings),
        style: flowText(Tk.tSm, height: 1.5),
        textDirection: call.error != null ? null : TextDirection.ltr,
      ),
    ],
  );
}
