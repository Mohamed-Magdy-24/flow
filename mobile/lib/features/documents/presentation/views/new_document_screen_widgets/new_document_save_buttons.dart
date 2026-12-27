import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Save as a draft, or save and submit.
class NewDocumentSaveButtons extends StatelessWidget {
  const NewDocumentSaveButtons({
    super.key,
    required this.busy,
    required this.t,
    required this.onSave,
  });

  final bool busy;
  final Strings t;
  final void Function(bool submit) onSave;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: OutlinedButton(
          onPressed: busy ? null : () => onSave(false),
          child: Text(t('saveDraft')),
        ),
      ),
      const SizedBox(width: Tk.s3),
      Expanded(
        child: FilledButton(
          onPressed: busy ? null : () => onSave(true),
          child: Text(t('saveAndSubmit')),
        ),
      ),
    ],
  );
}
