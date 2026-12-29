import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/two_factor_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/two_factor_forms.dart';

/// The recovery codes, shown once right after they are issued: the server
/// keeps only their digests, so there is no second look.
class TwoFactorCodesView extends StatelessWidget {
  const TwoFactorCodesView({
    super.key,
    required this.strings,
    required this.codes,
    required this.onDone,
  });

  final Strings strings;
  final List<String> codes;
  final VoidCallback onDone;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        strings('account.twoFactorRecoveryTitle'),
        style: flowText(Tk.tSm, w: FontWeight.w600),
      ),
      const SizedBox(height: Tk.s1),
      Text(
        strings('account.twoFactorRecoveryNote'),
        style: flowText(Tk.tXs, color: Palette.muted),
      ),
      const SizedBox(height: Tk.s3),
      for (final code in codes)
        Padding(
          padding: const EdgeInsets.only(bottom: Tk.s1),
          child: SelectableText(
            Strings.ltr(code),
            style: flowText(Tk.tSm),
          ),
        ),
      const SizedBox(height: Tk.s2),
      TextButton(
        onPressed: onDone,
        child: Text(strings('account.twoFactorRecoveryDone')),
      ),
    ],
  );
}

/// Password and a current code together: turning the second factor off, or
/// replacing every recovery code. The same pair the server demands.
class TwoFactorPasswordCodeForm extends StatelessWidget {
  const TwoFactorPasswordCodeForm({
    super.key,
    required this.strings,
    required this.state,
    required this.hint,
    required this.label,
    required this.onPassword,
    required this.onCode,
    required this.onConfirm,
    required this.onCancel,
  });

  final Strings strings;
  final TwoFactorState state;
  final String hint;
  final String label;
  final ValueChanged<String> onPassword;
  final ValueChanged<String> onCode;
  final VoidCallback onConfirm;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(hint, style: flowText(Tk.tXs, color: Palette.muted)),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('account.currentPassword'),
        required: true,
        initialValue: state.password,
        obscure: true,
        showLabel: strings('showPassword'),
        hideLabel: strings('hidePassword'),
        onChanged: onPassword,
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('account.twoFactorCode'),
        required: true,
        initialValue: state.code,
        maxLength: 32,
        onChanged: onCode,
        onSubmitted: (_) => onConfirm(),
      ),
      const SizedBox(height: Tk.s3),
      TwoFactorButtons(
        strings: strings,
        primary: label,
        onPrimary: state.password.isEmpty || !state.codeReady || state.busy
            ? null
            : onConfirm,
        onCancel: onCancel,
      ),
    ],
  );
}
