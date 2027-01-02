import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// His 17.7: when he uploads the paper he chooses whether it is custody or not, even for an
/// administrative paper or an advance that is not custody. Off until he says otherwise, and the line
/// under it says which of the two pays for the paper, so the choice is never a guess.
class NewDocumentCustodyChoice extends StatelessWidget {
  const NewDocumentCustodyChoice({
    super.key,
    required this.t,
    required this.custody,
    required this.onChanged,
  });

  final Strings t;
  final bool custody;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      InkWell(
        onTap: () => onChanged(!custody),
        child: Row(
          children: [
            Checkbox(value: custody, onChanged: (value) => onChanged(value ?? false)),
            Expanded(child: Text(t('custodyLabel'), style: flowText(Tk.tSm))),
          ],
        ),
      ),
      Padding(
        padding: const EdgeInsetsDirectional.only(start: Tk.s5),
        child: Text(t('custodyHint'), style: flowText(Tk.tXs, color: Palette.muted)),
      ),
    ],
  );
}
