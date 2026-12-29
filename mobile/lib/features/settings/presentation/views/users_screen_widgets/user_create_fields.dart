import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Name, email and password for a new person. Every keystroke reports up so
/// the sheet can re-check whether the form may be submitted.
class UserCreateFields extends StatelessWidget {
  const UserCreateFields({
    super.key,
    required this.strings,
    required this.name,
    required this.email,
    required this.password,
    required this.onChanged,
  });

  final Strings strings;
  final TextEditingController name;
  final TextEditingController email;
  final TextEditingController password;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      FlowField(
        label: strings('account.fullName'),
        required: true,
        controller: name,
        rtlAware: true,
        onChanged: (_) => onChanged(),
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('account.email'),
        required: true,
        controller: email,
        keyboard: TextInputType.emailAddress,
        onChanged: (_) => onChanged(),
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('settings.password'),
        required: true,
        controller: password,
        obscure: true,
        showLabel: strings('showPassword'),
        hideLabel: strings('hidePassword'),
        hint: strings('settings.passwordHint'),
        onChanged: (_) => onChanged(),
      ),
    ],
  );
}
