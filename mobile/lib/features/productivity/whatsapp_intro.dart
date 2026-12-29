import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:material_ui/material_ui.dart';
/// The page title, its hint and whether the account is set up to send.
class WhatsAppIntro extends StatelessWidget {
  const WhatsAppIntro({super.key, required this.strings, required this.configured});

  final Strings strings;
  final bool? configured;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(strings('whatsappTitle'), style: flowText(Tk.tLg, w: FontWeight.w600)),
      const SizedBox(height: Tk.s2),
      Text(strings('whatsappHint'), style: flowText(Tk.tSm, color: Palette.muted)),
      if (configured != null) ...[
        const SizedBox(height: Tk.s2),
        Text(
          configured! ? strings('whatsappReady') : strings('whatsappMissing'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
      ],
    ],
  );
}
