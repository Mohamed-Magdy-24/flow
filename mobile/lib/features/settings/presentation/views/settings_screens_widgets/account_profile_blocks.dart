import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_field_label.dart';
import 'package:material_ui/material_ui.dart';
/// The account's Flow id and the line that explains what it is for.
class AccountFlowIdBlock extends StatelessWidget {
  const AccountFlowIdBlock({
    super.key,
    required this.strings,
    required this.publicId,
  });

  final Strings strings;
  final String publicId;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      AccountFieldLabel(strings('account.flowId')),
      Text(
        publicId,
        textDirection: TextDirection.ltr,
        style: flowText(Tk.tMd, w: FontWeight.w600),
      ),
      Text(
        strings('account.flowIdHint'),
        style: flowText(Tk.tXs, color: Palette.muted),
      ),
    ],
  );
}

/// The save button for the profile card.
class AccountProfileSave extends StatelessWidget {
  const AccountProfileSave({
    super.key,
    required this.strings,
    required this.canSave,
    required this.onSave,
  });

  final Strings strings;
  final bool canSave;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) => Align(
    alignment: AlignmentDirectional.centerStart,
    child: FilledButton(
      onPressed: canSave ? onSave : null,
      child: Text(strings('account.saveProfile')),
    ),
  );
}
