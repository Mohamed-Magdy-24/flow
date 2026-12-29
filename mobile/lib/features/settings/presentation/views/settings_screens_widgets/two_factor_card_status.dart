import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/two_factor_cubit.dart';

/// One sentence for where the account stands, and nothing at all while the
/// first read is still out.
class TwoFactorStatusLine extends StatelessWidget {
  const TwoFactorStatusLine({
    super.key,
    required this.strings,
    required this.state,
  });

  final Strings strings;
  final TwoFactorState state;

  @override
  Widget build(BuildContext context) {
    if (state.unavailable) {
      return Text(
        strings('account.twoFactorUnavailable'),
        style: flowText(Tk.tXs, color: Palette.muted),
      );
    }
    final status = state.status;
    if (status == null) return const SizedBox.shrink();
    if (!status.enabled) {
      return Text(
        strings('account.twoFactorOff'),
        style: flowText(Tk.tSm),
      );
    }
    final since = status.enabledAt;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          since == null
              ? strings('account.twoFactorOnNow')
              : strings(
                  'account.twoFactorOn',
                ).replaceAll('{at}', formatDate(since, isAr: strings.isAr)),
          style: flowText(Tk.tSm),
        ),
        Text(
          strings(
            'account.twoFactorCodesLeft',
          ).replaceAll('{count}', '${status.recoveryCodesLeft}'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
      ],
    );
  }
}

/// Turn it on; or, once it is on, new recovery codes or turn it off.
class TwoFactorIdleActions extends StatelessWidget {
  const TwoFactorIdleActions({
    super.key,
    required this.strings,
    required this.state,
    required this.onOpen,
  });

  final Strings strings;
  final TwoFactorState state;
  final ValueChanged<TwoFactorStep> onOpen;

  @override
  Widget build(BuildContext context) {
    if (state.unavailable) return const SizedBox.shrink();
    final status = state.status;
    if (status == null) return const SizedBox.shrink();
    if (!status.enabled) {
      return Align(
        alignment: AlignmentDirectional.centerStart,
        child: FilledButton(
          onPressed: () => onOpen(TwoFactorStep.enroll),
          child: Text(strings('account.twoFactorEnable')),
        ),
      );
    }
    return Wrap(
      spacing: Tk.s2,
      runSpacing: Tk.s2,
      children: [
        OutlinedButton(
          onPressed: () => onOpen(TwoFactorStep.regenerate),
          child: Text(strings('account.twoFactorRegenerate')),
        ),
        TextButton(
          onPressed: () => onOpen(TwoFactorStep.disable),
          child: Text(strings('account.twoFactorDisable')),
        ),
      ],
    );
  }
}
