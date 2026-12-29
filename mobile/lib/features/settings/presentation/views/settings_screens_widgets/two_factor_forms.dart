import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/two_factor_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/two_factor_qr.dart';

/// The password that starts an enrollment. Nothing changes on the account
/// until a code is confirmed, so this step is only a proof of identity.
class TwoFactorEnrollForm extends StatelessWidget {
  const TwoFactorEnrollForm({
    super.key,
    required this.strings,
    required this.state,
    required this.onPassword,
    required this.onBegin,
    required this.onCancel,
  });

  final Strings strings;
  final TwoFactorState state;
  final ValueChanged<String> onPassword;
  final VoidCallback onBegin;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        strings('account.twoFactorPasswordHint'),
        style: flowText(Tk.tXs, color: Palette.muted),
      ),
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
      TwoFactorButtons(
        strings: strings,
        primary: strings('account.twoFactorEnable'),
        onPrimary: state.password.isEmpty || state.busy ? null : onBegin,
        onCancel: onCancel,
      ),
    ],
  );
}

/// The QR, the secret to type instead, and the first code: confirming it is
/// what turns the second factor on.
class TwoFactorConfirmForm extends StatelessWidget {
  const TwoFactorConfirmForm({
    super.key,
    required this.strings,
    required this.state,
    required this.onCode,
    required this.onConfirm,
    required this.onCancel,
  });

  final Strings strings;
  final TwoFactorState state;
  final ValueChanged<String> onCode;
  final VoidCallback onConfirm;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) {
    final enrollment = state.enrollment;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings('account.twoFactorScan'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s3),
        if (enrollment != null && enrollment.qrModules.isNotEmpty)
          Center(
            child: TwoFactorQr(
              modules: enrollment.qrModules,
              label: strings('account.twoFactor'),
            ),
          ),
        if (enrollment != null && enrollment.secret.isNotEmpty) ...[
          const SizedBox(height: Tk.s3),
          Text(
            strings('account.twoFactorSecret'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s1),
          SelectableText(
            Strings.ltr(enrollment.secret),
            style: flowText(Tk.tSm, w: FontWeight.w600),
          ),
        ],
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
          primary: strings('account.twoFactorConfirm'),
          onPrimary: state.codeReady && !state.busy ? onConfirm : null,
          onCancel: onCancel,
        ),
      ],
    );
  }
}

/// The pair of buttons every step ends with: the one that acts, and cancel.
class TwoFactorButtons extends StatelessWidget {
  const TwoFactorButtons({
    super.key,
    required this.strings,
    required this.primary,
    required this.onPrimary,
    required this.onCancel,
  });

  final Strings strings;
  final String primary;
  final VoidCallback? onPrimary;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      FilledButton(onPressed: onPrimary, child: Text(primary)),
      const SizedBox(width: Tk.s2),
      TextButton(
        onPressed: onCancel,
        child: Text(strings('account.twoFactorCancel')),
      ),
    ],
  );
}
