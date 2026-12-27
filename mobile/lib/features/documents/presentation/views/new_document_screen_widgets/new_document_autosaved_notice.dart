import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The form is kept on the device while it is being filled.
class NewDocumentAutosavedNotice extends StatelessWidget {
  const NewDocumentAutosavedNotice({super.key, required this.t});

  final Strings t;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s4),
    child: Row(
      children: [
        Icon(LucideIcons.check, size: 14, color: Palette.muted),
        const SizedBox(width: Tk.s2),
        Text(t('saved'), style: flowText(Tk.tXs, color: Palette.muted)),
      ],
    ),
  );
}
