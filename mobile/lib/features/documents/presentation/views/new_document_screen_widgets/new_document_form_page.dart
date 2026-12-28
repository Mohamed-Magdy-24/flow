import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The new-document page around the form card.
class NewDocumentFormPage extends StatelessWidget {
  const NewDocumentFormPage({super.key, required this.t, required this.card});

  final Strings t;
  final Widget card;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: FlowTopBar(
      leading: RoundIconButton(
        icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
        tooltip: t('back'),
        onPressed: () => FlowPop.safePop<Object?>(context),
      ),
    ),
    body: ListView(
      padding: EdgeInsets.fromLTRB(
        Tk.s4,
        Tk.s5,
        Tk.s4,
        Tk.s8 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: Tk.s4),
          child: Text(
            t('newTitle'),
            style: flowText(
              Tk.tDisplay,
              w: FontWeight.w600,
              height: 1.15,
              letter: -0.68,
            ),
          ),
        ),
        card,
      ],
    ),
  );
}
